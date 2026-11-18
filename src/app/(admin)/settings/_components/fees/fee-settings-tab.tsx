"use client";

/**
 * ฟอร์มค่าจอดตาม System Settings เฟรม 10.3 และข้อกำหนดค่าจอดที่อัปเดตภายหลัง
 * ค่าเริ่มต้น/เงื่อนไขมาจาก settings/settings.json; รายการอาคารมาจาก parking-lot-types.json
 * Preview ใช้ calculateParkingCharge() ร่วมกับ Customer เพื่อให้กติกาชั่วโมงฟรีตรงกัน
 * ค่าที่พิมพ์เป็น FeeDraft จนกดบันทึก จึงเขียน Settings store และ Audit Log
 */
import { useState } from "react";

import { Button } from "@/components/tailgrids/core/button";
import { Input } from "@/components/tailgrids/core/input";
import {
  calculateParkingCharge,
  setSettings,
  useSettings,
  type Settings,
} from "@/db/settings/settings";
import type { ParkingLotType } from "@/db/parking-lot-types/parking-lot-types";
import { useParkingLotTypes } from "@/db/parking-lot-types/parking-lot-types-store";
import { cn } from "@/utils/cn";
import { logSettingsAction } from "../setting-functions";

/**
 * ฟอร์มแก้ Settings โดยคงค่าที่กำลังพิมพ์เป็น draft ในหน่วยความจำก่อน
 * เมื่อกดบันทึกจึงแปลงเป็นชนิดข้อมูลจริง เขียนผ่าน settings store และลง Audit Log
 */
type FeeDraft = {
  pricePerHour: string; // ราคาตั้งต้น ใช้เมื่อประเภทลานจอดนั้นไม่มีราคาเฉพาะ
  freeParkingHours: string; // ชั่วโมงแรกที่ยกเว้นค่าจอด; แปลงเป็น number ก่อนบันทึก
  exitGraceMinutes: string; // เวลาผ่อนผันหลังจ่าย; แปลงเป็น number ก่อนบันทึก
  recalcOvertime: boolean; // กำหนดว่าจะคำนวณยอดใหม่หลังพ้นเวลาผ่อนผันหรือไม่
  parkingLotRates: Record<string, string>; // ราคาแต่ละอาคาร ใช้ ID อาคารเป็น key เพื่อไม่ผูกกับชื่อที่แก้ได้
};

// สร้างค่าที่แสดงในช่องกรอกจาก settings store ปัจจุบันและรายการอาคารใน store
function createDraft(
  settings: Settings,
  parkingLotTypes: readonly ParkingLotType[],
): FeeDraft {
  // แปลง rate map ที่เก็บเป็น number ให้เป็นข้อความสำหรับ controlled input
  const parkingLotRates: Record<string, string> = {};
  parkingLotTypes.forEach(({ id }) => {
    // ใช้ ID อาคารเป็น key; ช่องว่างหมายถึงยังไม่มีราคาเฉพาะและจะ fallback
    const rate = settings.pricePerHourByParkingLotType[id];
    parkingLotRates[id] = rate === undefined ? "" : String(rate);
  });
  return {
    pricePerHour: String(settings.pricePerHour),
    freeParkingHours: String(settings.freeParkingHours),
    exitGraceMinutes: String(settings.exitGraceMinutes),
    recalcOvertime: settings.recalcOvertime,
    parkingLotRates,
  };
}

// ราคาต้องเป็นค่าบวกและมีทศนิยมได้ไม่เกินสองตำแหน่ง ตามจำนวนเงินที่ระบบเก็บ
function isValidRate(value: string): boolean {
  const rate = Number(value);
  return (
    Number.isFinite(rate) &&
    rate > 0 &&
    Math.abs(Math.round(rate * 100) - rate * 100) < 1e-9
  );
}

// ใช้จัดรูปแบบตัวอย่างและข้อความ Audit; ค่าที่เก็บใน Settings ยังคงเป็น number
function formatMoney(value: number): string {
  return new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}
// จัดรูปแบบแถวหัวข้อให้ไอคอน ชื่อ และช่องกรอกของแต่ละค่ามีโครงเดียวกัน
function SettingRow({
  iconClass,
  title,
  required = false,
  children,
}: {
  iconClass: "bi-wallet2" | "bi-building" | "bi-gift" | "bi-clock"; // Bootstrap Icon ของหัวข้อแถว
  title: string; // ชื่อการตั้งค่าที่แสดงด้านบน
  required?: boolean; // true เมื่อค่าด้านในเป็นข้อมูลจำเป็น
  children: React.ReactNode; // เนื้อหา input/คำอธิบายของแถวนั้น
}) {
  return (
    <div className="flex items-start gap-3 py-5">

      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
        <i className={cn("bi leading-none text-h3", iconClass)} aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">

        <h3 className="text-body font-semibold text-fg">
          {title}
          {required && <span className="text-danger"> *</span>}
        </h3>
        {children}
      </div>
    </div>
  );
}

export function FeeSettingsTab({
  actor,
  role,
  onSaved,
}: {
  actor: string; // username ที่ใช้ระบุผู้แก้ไขใน Audit Log
  role: "Superadmin" | "Admin"; // Role ของผู้ใช้ปัจจุบัน
  onSaved: () => void; // แจ้ง parent ให้แสดง toast เมื่อบันทึกสำเร็จ
}) {
  // settings และ parkingLotTypes เป็นค่าที่บันทึกแล้ว; draft เป็นสำเนาที่ผู้ดูแลแก้ได้ก่อนกดบันทึก
  const settings = useSettings();
  const parkingLotTypes = useParkingLotTypes();
  // initializer ทำงานตอน mount เพื่อให้ draft เริ่มจาก snapshot ปัจจุบันของทั้งสอง store
  const [draft, setDraft] = useState(() =>
    createDraft(settings, parkingLotTypes),
  );
  // เก็บข้อความ validation ไว้แสดงข้างปุ่มบันทึก ไม่เขียนค่าที่ไม่ถูกต้องลง store
  const [error, setError] = useState("");

  // แก้ราคาอาคารหนึ่งรายการโดยไม่ทับค่าของอาคารอื่นใน draft
  function updateParkingLotRate(id: string, value: string) {
    setDraft((current) => ({
      ...current,
      parkingLotRates: { ...current.parkingLotRates, [id]: value },
    }));
  }
  // Number() ใช้เฉพาะคำนวณ/validation; draft ยังคง string เพื่อรองรับการพิมพ์ชั่วคราว
  const price = Number(draft.pricePerHour);
  const freeHours = Number(draft.freeParkingHours);
  const graceMinutes = Number(draft.exitGraceMinutes);
  // เปรียบเทียบ draft กับค่าที่บันทึกแล้ว เพื่อเปิด/ปิดปุ่มยกเลิกและบันทึก
  const changed =
    draft.pricePerHour !== String(settings.pricePerHour) ||
    draft.freeParkingHours !== String(settings.freeParkingHours) ||
    draft.exitGraceMinutes !== String(settings.exitGraceMinutes) ||
    draft.recalcOvertime !== settings.recalcOvertime ||
    parkingLotTypes.some(
      ({ id }) =>
        (draft.parkingLotRates[id] ?? "") !==
        (settings.pricePerHourByParkingLotType[id] === undefined
          ? ""
          : String(settings.pricePerHourByParkingLotType[id])),
    );
  // ตัวอย่าง 3 ชั่วโมงใช้ helper เดียวกับ Customer Pay เพื่อให้กติกาหักชั่วโมงฟรี/ปัดขึ้นตรงกัน
  const example = calculateParkingCharge(180, price, freeHours);
  const validPrice = isValidRate(draft.pricePerHour);
  const validFreeHours = Number.isSafeInteger(freeHours) && freeHours >= 0;
  const validGrace = Number.isSafeInteger(graceMinutes) && graceMinutes > 0;
  // ช่องราคาอาคารว่างได้ (จะใช้ราคาตั้งต้น); ถ้ากรอกต้องผ่านกฎราคาต่อชั่วโมง
  const validParkingLotRates = parkingLotTypes.every(({ id }) => {
    const value = draft.parkingLotRates[id] ?? "";
    if (value === "") return true;
    return isValidRate(value);
  });
  // ยกเลิกการแก้ไขโดยสร้าง draft ใหม่จากค่าที่บันทึกอยู่ ไม่เขียน store
  function cancel() {
    // ทิ้งค่าที่ยังไม่บันทึก แล้วโหลด draft ใหม่จากค่าปัจจุบันของ stores
    setDraft(createDraft(settings, parkingLotTypes));
    setError("");
  }
  // จุด commit เดียวของฟอร์ม: validate → แปลงชนิด → persist → Audit → แจ้ง parent
  function save() {
    // ตรวจทุกช่องก่อนแปลงหรือเขียน เพื่อไม่ให้ Settings และหน้าคิดเงินรับค่าผิดรูปแบบ
    if (
      !validPrice ||
      !validFreeHours ||
      !validGrace ||
      !validParkingLotRates
    ) {
      setError(
        "ตรวจสอบข้อมูลอีกครั้ง: ราคาและอัตราแยกตามประเภทลานจอดต้องมากกว่า 0 และไม่เกิน 2 ตำแหน่งทศนิยม · ชั่วโมงฟรีต้องเป็นจำนวนเต็มตั้งแต่ 0 · เวลาออกต้องเป็นจำนวนนาทีมากกว่า 0",
      );
      return;
    }
    // เก็บเฉพาะราคาที่ระบุจริง; key ที่หายไปหมายถึงให้ใช้ pricePerHour เป็นค่าเริ่มต้น
    const pricePerHourByParkingLotType: Record<string, number> = {};
    parkingLotTypes.forEach(({ id }) => {
      const value = draft.parkingLotRates[id] ?? "";
      if (value !== "") pricePerHourByParkingLotType[id] = Number(value);
    });
    // สร้าง Settings ชุดใหม่ที่เก็บใน store; ค่าตัวเลขถูกแปลงจากข้อความในฟอร์มแล้ว
    const next = {
      ...settings,
      pricePerHour: price,
      pricePerHourByParkingLotType,
      freeParkingHours: freeHours,
      exitGraceMinutes: graceMinutes,
      recalcOvertime: draft.recalcOvertime,
    };
    // รวบรวมเฉพาะฟิลด์ที่เปลี่ยน เพื่อให้ Audit Log บอกค่าก่อนและหลังได้
    const changes: { field: string; before: string; after: string }[] = [];
    if (settings.pricePerHour !== price) {
      changes.push({
        field: "ราคาต่อชั่วโมง (ค่าตั้งต้น)",
        before: `${formatMoney(settings.pricePerHour)} บาท`,
        after: `${formatMoney(price)} บาท`,
      });
    }
    parkingLotTypes.forEach(({ id, name }) => {
      const before = settings.pricePerHourByParkingLotType[id];
      const after = pricePerHourByParkingLotType[id];
      if (before === after) return;
      changes.push({
        field: `ราคาต่อชั่วโมง · ${name}`,
        before:
          before === undefined
            ? `ใช้ค่าตั้งต้น ${formatMoney(settings.pricePerHour)} บาท`
            : `${formatMoney(before)} บาท`,
        after:
          after === undefined
            ? `ใช้ค่าตั้งต้น ${formatMoney(price)} บาท`
            : `${formatMoney(after)} บาท`,
      });
    });
    if (settings.freeParkingHours !== freeHours) {
      changes.push({
        field: "ชั่วโมงที่จอดฟรี",
        before: `${settings.freeParkingHours} ชั่วโมง`,
        after: `${freeHours} ชั่วโมง`,
      });
    }
    if (settings.exitGraceMinutes !== graceMinutes) {
      changes.push({
        field: "เวลาออกหลังชำระ",
        before: `${settings.exitGraceMinutes} นาที`,
        after: `${graceMinutes} นาที`,
      });
    }
    if (settings.recalcOvertime !== draft.recalcOvertime) {
      changes.push({
        field: "คิดค่าจอดใหม่เมื่อออกเกินเวลา",
        before: settings.recalcOvertime ? "เปิด" : "ปิด",
        after: draft.recalcOvertime ? "เปิด" : "ปิด",
      });
    }
    // เขียนค่าผ่าน store กลาง แล้วบันทึกผู้แก้และรายละเอียดการเปลี่ยนแปลง
    setSettings(next);
    logSettingsAction({
      actor,
      role,
      action: "แก้ไข",
      detail: "แก้ไขค่าจอดและการชำระเงิน",
      target: "System Settings · ค่าจอดและการชำระเงิน",
      title: "แก้ไขค่าจอดและการชำระเงิน",
      changes,
    });
    // ใช้ค่าที่เพิ่งบันทึกเป็น draft ใหม่ ปิดสถานะ dirty และแจ้ง parent ให้แสดง toast
    setDraft(createDraft(next, parkingLotTypes));
    setError("");
    onSaved();
  }
  return (
    <div className="flex flex-col items-start gap-4 lg:flex-row">

      {/* ฟอร์มหลัก: ค่าด้านซ้ายถูกเก็บเป็น draft และเขียนลง Settings เมื่อกดบันทึกเท่านั้น */}
      <section className="w-full min-w-0 overflow-hidden rounded-xl border border-line bg-surface lg:flex-1">

        <header className="border-b border-line px-5 py-4">
          <h2 className="text-h3 font-semibold text-fg">
            ค่าจอดและการชำระเงิน
          </h2>
          <p className="mt-1 text-label text-fg-3">
            ใช้กำหนดค่าจอดและสร้าง PromptPay QR ให้ผู้ใช้สแกนจ่าย
          </p>
        </header>


        <div className="divide-y divide-line px-5">

          <SettingRow
            iconClass="bi-wallet2"
            title="ราคาต่อชั่วโมง (ค่าตั้งต้น)"
            required
          >
            <p className="text-label text-fg-3">
              ใช้กับทุกประเภทที่ไม่ได้กำหนดราคาแยก
            </p>
            <div className="flex items-center">

              <Input
                aria-label="ราคาต่อชั่วโมง"
                className="max-w-40 rounded-r-none"
                type="number"
                min="0.01"
                step="0.01"
                value={draft.pricePerHour}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    pricePerHour: event.target.value,
                  }))
                }
                error={!validPrice}
              />
              <span className="flex h-9 items-center rounded-r-md border border-l-0 border-line bg-subtle px-3 text-control text-fg-2">
                บาท / ชั่วโมง
              </span>
            </div>
            <p className="text-label text-fg-3">
              ตั้งแต่จำนวนเต็มหรือทศนิยม 2 ตำแหน่ง · ต้องมากกว่า 0
            </p>
          </SettingRow>


          {/* ราคา override ผูกด้วย ID อาคาร; เว้นว่างจะ fallback ไปยังราคาตั้งต้น */}
          <SettingRow iconClass="bi-building" title="ค่าจอดแยกตามประเภทลานจอด">
            <p className="text-label text-fg-3">
              เว้นว่างเพื่อใช้ราคาตั้งต้น · กำหนดได้เป็นรายประเภทลานจอด
            </p>
            <div className="flex flex-col divide-y divide-line rounded-lg border border-line">
              {parkingLotTypes.map(({ id, name }) => {
                const value = draft.parkingLotRates[id] ?? "";
                const valid = value === "" || isValidRate(value);
                return (
                  <div key={id} className="flex items-center gap-3 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-body font-medium text-fg">
                        {name}
                      </p>
                      <p className="text-label text-fg-3">
                        ค่าตั้งต้น ฿{formatMoney(price)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center">

                      <Input
                        aria-label={`ราคาต่อชั่วโมง ${name}`}
                        className="w-24 rounded-r-none"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={value}
                        placeholder={String(price)}
                        onChange={(event) =>
                          updateParkingLotRate(id, event.target.value)
                        }
                        error={!valid}
                      />
                      <span className="flex h-9 items-center rounded-r-md border border-l-0 border-line bg-subtle px-2 text-label text-fg-2">
                        บาท/ชม.
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </SettingRow>


          <SettingRow iconClass="bi-gift" title="จำนวนชั่วโมงที่จอดฟรี">
            <p className="text-label text-fg-3">
              ฟรีตามจำนวนชั่วโมงแรกของการจอดแต่ละครั้ง
              หลังจากนั้นคิดค่าจอดตามชั่วโมงที่เกิน
            </p>
            <div className="flex items-center">

              <Input
                aria-label="จำนวนชั่วโมงที่จอดฟรี"
                className="max-w-40 rounded-r-none"
                type="number"
                min="0"
                step="1"
                value={draft.freeParkingHours}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    freeParkingHours: event.target.value,
                  }))
                }
                error={!validFreeHours}
              />
              <span className="flex h-9 items-center rounded-r-md border border-l-0 border-line bg-subtle px-3 text-control text-fg-2">
                ชั่วโมง
              </span>
            </div>
            <p className="text-label text-fg-3">
              0 = ไม่มีชั่วโมงฟรี · เริ่มนับใหม่เมื่อรถเข้าจอดครั้งใหม่
              ไม่เริ่มใหม่หลังชำระ
            </p>
          </SettingRow>


          <SettingRow
            iconClass="bi-clock"
            title="เวลาออกจากที่จอดหลังชำระเงิน"
            required
          >
            <p className="text-label text-fg-3">
              หลังสแกนจ่าย QR แล้ว ผู้ใช้ต้องออกจากที่จอดภายในเวลานี้
              หากเกินเวลา ประตูจะไม่เปิดจนกว่าจะชำระส่วนที่เกิน
            </p>
            <div className="flex items-center">

              <Input
                aria-label="เวลาออกหลังชำระ"
                className="max-w-40 rounded-r-none"
                type="number"
                min="1"
                step="1"
                value={draft.exitGraceMinutes}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    exitGraceMinutes: event.target.value,
                  }))
                }
                error={!validGrace}
              />
              <span className="flex h-9 items-center rounded-r-md border border-l-0 border-line bg-subtle px-3 text-control text-fg-2">
                นาที
              </span>
            </div>
            <p className="text-label text-fg-3">
              จำนวนเต็มเท่านั้น · ต้องมากกว่า 0
            </p>
          </SettingRow>


          <div className="flex items-start gap-3 py-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
              <i className="bi bi-arrow-repeat leading-none text-h3" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-body font-semibold text-fg">
                คิดค่าจอดใหม่เมื่อออกเกินเวลา
              </p>
              <p className="mt-1 text-label text-fg-2">
                เกินเวลาออกแล้วให้คิดค่าจอดใหม่
                นับจากเวลาที่ชำระครั้งล่าสุดจนถึงเวลาออกจริง ตามราคาต่อชั่วโมง
                แล้วสร้าง QR ให้ชำระส่วนที่เกิน
              </p>
              <p className="mt-1 text-label text-fg-3">
                ปิดไว้ = เกินเวลาแล้วออกได้โดยไม่คิดเงินเพิ่ม
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={draft.recalcOvertime}
              aria-label="คิดค่าจอดใหม่เมื่อออกเกินเวลา"
              onClick={() =>
                setDraft((current) => ({
                  ...current,
                  recalcOvertime: !current.recalcOvertime,
                }))
              }
              className={cn(
                "relative mt-1 h-6 w-11 shrink-0 rounded-full transition-colors",
                draft.recalcOvertime ? "bg-primary" : "bg-line-strong",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-5 rounded-full bg-white transition-transform",
                  draft.recalcOvertime ? "left-5.5" : "left-0.5",
                )}
              />
            </button>
          </div>
        </div>


        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-subtle px-5 py-3.5">
          <div className="min-w-0">
            <p className="text-label text-fg-3">
              บันทึกการเปลี่ยนแปลงลง Audit Logs
            </p>
            {error && (
              <p role="alert" className="mt-1 max-w-140 text-label text-danger">
                {error}
              </p>
            )}
          </div>
          <div className="flex gap-2">

            <Button variant="secondary" onClick={cancel} disabled={!changed}>
              ยกเลิก
            </Button>

            <Button onClick={save} disabled={!changed}>
              บันทึก
            </Button>
          </div>
        </footer>
      </section>


      {/* Preview เป็นข้อมูลคำนวณจาก draft ปัจจุบันเท่านั้น ยังไม่บันทึกลง Settings */}
      <section className="w-full overflow-hidden rounded-xl border border-line bg-surface lg:w-100 lg:shrink-0">
        <header className="border-b border-line px-5 py-4">
          <h2 className="text-h3 font-semibold text-fg">
            ตัวอย่างจากค่าที่ตั้งไว้
          </h2>
        </header>
        <div className="flex flex-col gap-5 p-5">

          <div className="rounded-xl bg-subtle p-4">
            <p className="text-label text-fg-3">ตัวอย่างจากราคาตั้งต้น</p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="text-control font-medium text-fg">
                จอด 3 ชั่วโมง · ฟรี {validFreeHours ? freeHours : 0} ชั่วโมง
              </p>
              <p className="text-h2 font-bold tabular-nums text-primary">
                {validPrice && validFreeHours
                  ? formatMoney(example.amount)
                  : "—"}{" "}
                บาท
              </p>
            </div>
            <p className="mt-2 text-label text-fg-3">
              {validPrice && validFreeHours
                ? example.billedHours > 0
                  ? `คิด ${example.billedHours} ชม. × ${formatMoney(price)} บาท`
                  : "อยู่ในช่วงเวลาจอดฟรี"
                : "กรอกค่าจอดให้ถูกต้องเพื่อดูตัวอย่าง"}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
