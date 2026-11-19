"use client";

import { useRef, useState, type FormEvent } from "react";
import { Car, Check, LogIn, LogOut } from "lucide-react";

import { THAI_PROVINCES, useCurrentDateTime } from "@/components/functions";
import { Button } from "@/components/tailgrids/core/button";
import { Card, CardBody, CardHeader } from "@/components/tailgrids/core/card";
import { FormAlert } from "@/components/tailgrids/core/form-alert";
import { Input } from "@/components/tailgrids/core/input";
import { KpiCard } from "@/components/tailgrids/core/kpi-card";
import { siteConfig } from "@/config/site";
import { useParkingLayout } from "@/db/floors/parking-layout-store";
import { usePayments } from "@/db/payments/payments-store";
import { VEHICLE_TYPES, type VehicleType } from "@/db/sessions/session-schema";
import { useRuntimeSessions } from "@/db/sessions/sessions-store";
import { buildingNameOfSession } from "@/db/settings/session-rate";
import { useSettings } from "@/db/settings/settings";
import { formatInt } from "@/utils/format";
import { cn } from "@/utils/cn";

import { amountDueFor, DemoFormError, localDateTimeInput, payDemoExit, saveDemoEntry, saveDemoExit, sessionTimeFromInput, type DemoField } from "./kiosk-demo-actions";
import { RuntimeSessionsTable } from "./runtime-sessions-table";

const selectClass = "h-14 w-full rounded-xl border border-line bg-surface px-4 text-lead text-fg focus:border-focus focus:outline-none focus:ring-1 focus:ring-focus disabled:opacity-50";
const labelClass = "flex flex-col gap-1.5 text-body font-medium text-fg";
const buttonClass = "w-full hover:bg-primary";

/** `field` is the form field an error is about (when it is about one): it gets aria-invalid and the focus. */
type Feedback = { kind: "success" | "error"; message: string; field?: DemoField } | null;

const FIELD_ID: Record<DemoField, string> = {
  plate: "demo-plate",
  province: "demo-province",
  vehicleType: "demo-vehicle-type",
  building: "demo-building",
  entryTime: "demo-entry-time",
  exitSession: "demo-exit-session",
  exitTime: "demo-exit-time",
};

/** The error to show for a failed save, and the field to point at. */
function errorOf(error: unknown, fallback: string): Feedback {
  return { kind: "error", message: error instanceof Error ? error.message : fallback, field: error instanceof DemoFormError ? error.field : undefined };
}

/** Moves focus to the field an error is about, once the form has drawn the error. */
function focusField(feedback: Feedback) {
  if (feedback?.field) setTimeout(() => document.getElementById(FIELD_ID[feedback.field as DemoField])?.focus(), 0);
}

/** aria-invalid and aria-describedby for a field, when the form's error is about it. */
function invalidProps(feedback: Feedback, field: DemoField, messageId: string) {
  return feedback?.kind === "error" && feedback.field === field ? ({ "aria-invalid": true, "aria-describedby": messageId } as const) : {};
}

function SaveFeedback({ id, feedback }: { id: string; feedback: Feedback }) {
  if (!feedback) return null;
  return feedback.kind === "error" ? (
    <FormAlert id={id}>{feedback.message}</FormAlert>
  ) : (
    <div role="status" className="flex items-start gap-2 rounded-lg bg-success-soft px-3 py-2.5 text-body text-success">
      <Check size={16} className="shrink-0" aria-hidden="true" />
      <p>{feedback.message}</p>
    </div>
  );
}

export function KioskDemoView() {
  const sessions = useRuntimeSessions();
  const { now } = useCurrentDateTime();
  const defaultTime = now ? localDateTimeInput(now) : "";
  const [plate, setPlate] = useState("");
  const [province, setProvince] = useState("");
  const [vehicleType, setVehicleType] = useState("");
  const [buildingChoice, setBuildingChoice] = useState("");
  const [entryDraft, setEntryDraft] = useState<string | null>(null);
  const [exitDraft, setExitDraft] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [entryFeedback, setEntryFeedback] = useState<Feedback>(null);
  const [exitFeedback, setExitFeedback] = useState<Feedback>(null);
  // Ref ล็อกทันที แม้ React ยังไม่ render จากการกดปุ่มรัว
  const saving = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const payments = usePayments();
  const settings = useSettings();
  const buildings = useParkingLayout();
  // The building stays on the first one until the user picks another; a choice that is no longer in the layout falls back to it.
  const buildingId = buildings.some((building) => building.id === buildingChoice) ? buildingChoice : (buildings[0]?.id ?? "");
  const parked = sessions.filter((session) => session.exitAt === null);
  const selected = parked.find((session) => session.id === selectedId);
  // ยอดค้างชำระ ณ เวลาออกที่เลือก (ติดตามรายการชำระสดจากอีกแท็บ /pay ด้วย)
  const exitStamp = sessionTimeFromInput(exitDraft ?? defaultTime);
  const due = selected && exitStamp ? amountDueFor(selected, payments, settings, exitStamp, buildings) : null;

  function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setIsSaving(true);
    try {
      const { session } = saveDemoEntry({ plate, province, vehicleType: vehicleType as VehicleType, buildingId, entryTime: entryDraft ?? defaultTime });
      setEntryFeedback({ kind: "success", message: `เพิ่มรถ ${session.plate} · ${session.province} สำเร็จ` });
      setPlate("");
      setVehicleType("");
      setEntryDraft(null);
    } catch (error) {
      const feedback = errorOf(error, "บันทึกรถเข้าไม่สำเร็จ กรุณาลองอีกครั้ง");
      setEntryFeedback(feedback);
      focusField(feedback);
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  function payExit() {
    if (saving.current || !selected) return;
    saving.current = true;
    setIsSaving(true);
    try {
      const payment = payDemoExit(selectedId, exitDraft ?? defaultTime);
      setExitFeedback({ kind: "success", message: `ชำระจำลอง ${formatInt(payment.amount)} บาท (${payment.ref}) สำเร็จ บันทึกเวลาออกได้แล้ว` });
    } catch (error) {
      const feedback = errorOf(error, "ชำระจำลองไม่สำเร็จ กรุณาลองอีกครั้ง");
      setExitFeedback(feedback);
      focusField(feedback);
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  function saveExit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setIsSaving(true);
    try {
      const { session } = saveDemoExit(selectedId, exitDraft ?? defaultTime);
      setExitFeedback({ kind: "success", message: `บันทึกเวลาออกรถ ${session.plate} · ${session.province} สำเร็จ` });
      // ไม่เลือกรถถัดไปอัตโนมัติ ป้องกันการกดซ้ำไปปิดรอบของรถอีกคัน
      setSelectedId("");
      setExitDraft(null);
    } catch (error) {
      const feedback = errorOf(error, "บันทึกเวลาออกไม่สำเร็จ กรุณาลองอีกครั้ง");
      setExitFeedback(feedback);
      focusField(feedback);
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  return (
    <main className="min-h-full bg-page p-4 text-fg sm:p-6 lg:p-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <header className="flex flex-col gap-2">
          <p className="text-body font-semibold text-primary">{siteConfig.brandName}</p>
          <h1 className="text-h1 font-bold sm:text-kiosk-md">Kiosk Demo</h1>
          <p className="text-lead text-fg-2">จำลองการบันทึกรถเข้าและออกจากลานจอด</p>
          <p className="rounded-xl border border-line bg-subtle p-4 text-body text-fg-2">Data Demo สำหรับทดสอบข้อมูลเท่านั้น บันทึกเวลาออกได้โดยไม่ตรวจการชำระเงิน และไม่มีการรับชำระหรือเปิดไม้กั้นจริง กรุณาใช้ข้อมูลสมมติ</p>
        </header>

        <div className="grid gap-4 sm:grid-cols-3">
          <KpiCard icon={Car} label="รถ Runtime ทั้งหมด" value={formatInt(sessions.length)} unit="คัน" />
          <KpiCard icon={LogIn} label="จอดอยู่" value={formatInt(parked.length)} unit="คัน" />
          <KpiCard icon={LogOut} label="ออกแล้ว" value={formatInt(sessions.length - parked.length)} unit="คัน" />
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="Entry Demo · รถเข้า" description="เพิ่มรอบจอดใหม่ด้วยทะเบียน จังหวัด ประเภทรถ อาคาร และเวลาเข้า ช่องจอดสุ่มจากช่องว่างที่เหมาะกับประเภทรถในอาคารที่เลือก" />
            <CardBody>
              <form aria-label="บันทึกรถเข้า" onSubmit={saveEntry} noValidate className="flex flex-col gap-4">
                <label className={cn(labelClass)} htmlFor="demo-plate">ทะเบียนรถ
                  <Input id="demo-plate" {...invalidProps(entryFeedback, "plate", "demo-entry-feedback")} error={entryFeedback?.field === "plate"} size="lg" placeholder="กรอกทะเบียนรถ" autoComplete="off" value={plate} onChange={(event) => { setPlate(event.target.value); setEntryFeedback(null); }} required className="tabular-nums" />
                </label>
                <label className={cn(labelClass)} htmlFor="demo-province">จังหวัด
                  <select id="demo-province" {...invalidProps(entryFeedback, "province", "demo-entry-feedback")} value={province} onChange={(event) => { setProvince(event.target.value); setEntryFeedback(null); }} className={cn(selectClass)} required>
                    <option value="">เลือกจังหวัด</option>
                    {THAI_PROVINCES.map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                </label>
                <label className={cn(labelClass)} htmlFor="demo-vehicle-type">ประเภทรถ
                  <select id="demo-vehicle-type" {...invalidProps(entryFeedback, "vehicleType", "demo-entry-feedback")} value={vehicleType} onChange={(event) => { setVehicleType(event.target.value); setEntryFeedback(null); }} className={cn(selectClass)} required>
                    <option value="">เลือกประเภทรถ</option>
                    {VEHICLE_TYPES.map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                </label>
                <label className={cn(labelClass)} htmlFor="demo-building">อาคาร
                  <select id="demo-building" {...invalidProps(entryFeedback, "building", "demo-entry-feedback")} value={buildingId} onChange={(event) => { setBuildingChoice(event.target.value); setEntryFeedback(null); }} className={cn(selectClass)} required>
                    {buildings.map((building) => <option key={building.id} value={building.id}>{building.name}</option>)}
                  </select>
                </label>
                <label className={cn(labelClass)} htmlFor="demo-entry-time">เวลาเข้า
                  <Input id="demo-entry-time" {...invalidProps(entryFeedback, "entryTime", "demo-entry-feedback")} error={entryFeedback?.field === "entryTime"} size="lg" type="datetime-local" value={entryDraft ?? defaultTime} onChange={(event) => { setEntryDraft(event.target.value); setEntryFeedback(null); }} required className="tabular-nums" />
                </label>
                <SaveFeedback id="demo-entry-feedback" feedback={entryFeedback} />
                <Button type="submit" size="lg" icon={LogIn} disabled={isSaving || !now} className={cn(buttonClass)}>บันทึกรถเข้า</Button>
              </form>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Exit Demo · รถออก" description="เลือกรถ Runtime ที่ยังจอดอยู่ เพื่อบันทึกเวลาออก" />
            <CardBody>
              <form aria-label="บันทึกรถออก" onSubmit={saveExit} noValidate className="flex flex-col gap-4">
                <label className={cn(labelClass)} htmlFor="demo-exit-session">รถที่ยังจอดอยู่
                  <select id="demo-exit-session" {...invalidProps(exitFeedback, "exitSession", "demo-exit-feedback")} value={selected?.id ?? ""} onChange={(event) => { setSelectedId(event.target.value); setExitDraft(null); setExitFeedback(null); }} disabled={parked.length === 0} className={cn(selectClass, "tabular-nums")} required>
                    <option value="">{parked.length === 0 ? "ไม่มีรถที่ยังจอดอยู่" : "เลือกรถที่ต้องการบันทึกเวลาออก"}</option>
                    {parked.map((session) => <option key={session.id} value={session.id}>{session.plate} · {session.province} · {buildingNameOfSession(session, buildings)} · {session.entryAt}</option>)}
                  </select>
                </label>
                {selected ? (
                  <dl className="flex flex-col gap-2 rounded-xl bg-subtle p-4 text-body">
                    <div className="flex flex-wrap justify-between gap-2"><dt className="text-fg-2">ทะเบียนรถ</dt><dd className="font-semibold tabular-nums">{selected.plate}</dd></div>
                    <div className="flex flex-wrap justify-between gap-2"><dt className="text-fg-2">จังหวัด</dt><dd>{selected.province}</dd></div>
                    <div className="flex flex-wrap justify-between gap-2"><dt className="text-fg-2">อาคาร</dt><dd>{buildingNameOfSession(selected, buildings)}</dd></div>
                    <div className="flex flex-wrap justify-between gap-2"><dt className="text-fg-2">เวลาเข้า</dt><dd className="tabular-nums">{selected.entryAt}</dd></div>
                    <div className="flex flex-wrap justify-between gap-2"><dt className="text-fg-2">ค่าจอด ณ เวลาออก</dt><dd className="font-semibold tabular-nums" data-testid="demo-due">{due === null ? "—" : due > 0 ? `${formatInt(due)} บาท · ยังไม่ชำระ` : "ชำระแล้ว / ไม่มียอดค้าง"}</dd></div>
                  </dl>
                ) : <p className="rounded-xl bg-subtle p-4 text-body text-fg-3">{parked.length === 0 ? "ยังไม่มีรถ Runtime ที่จอดอยู่ เพิ่มรถเข้าก่อนเพื่อทดลองบันทึกเวลาออก" : "เลือกรถเพื่อแสดงทะเบียน จังหวัด และเวลาเข้า"}</p>}
                <label className={cn(labelClass)} htmlFor="demo-exit-time">เวลาออก
                  <Input id="demo-exit-time" {...invalidProps(exitFeedback, "exitTime", "demo-exit-feedback")} error={exitFeedback?.field === "exitTime"} size="lg" type="datetime-local" min={selected?.entryAt.replace(" ", "T")} value={exitDraft ?? defaultTime} onChange={(event) => { setExitDraft(event.target.value); setExitFeedback(null); }} disabled={!selected} required className="tabular-nums" />
                </label>
                <SaveFeedback id="demo-exit-feedback" feedback={exitFeedback} />
                {due !== null && due > 0 && <Button type="button" size="lg" variant="secondary" disabled={isSaving} onClick={payExit} className={cn(buttonClass)}>ชำระจำลอง (QR) {formatInt(due)} บาท</Button>}
                <Button type="submit" size="lg" icon={LogOut} disabled={isSaving || !selected || !now || due === null || due > 0} className={cn(buttonClass)}>บันทึกเวลาออก</Button>
              </form>
            </CardBody>
          </Card>
        </div>

        <RuntimeSessionsTable sessions={sessions} buildings={buildings} />
        <p className="text-label text-fg-3">ข้อมูลใช้ร่วมกับ Customer และ Kiosk ในเบราว์เซอร์และโดเมนเดียวกัน การรีเฟรชยังเก็บข้อมูลไว้ แต่การเริ่มเซิร์ฟเวอร์ใหม่อาจล้างข้อมูล Demo ตามนโยบายระบบ</p>
      </div>
    </main>
  );
}
