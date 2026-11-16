"use client";

import {
  Building2,
  Clock3,
  Gift,
  RotateCw,
  Wallet,
} from "lucide-react";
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

// ค่าใน input เก็บเป็น string เพื่อให้ผู้ใช้พิมพ์ค่าระหว่างทาง เช่น "20." ได้
type FeeDraft = {
  pricePerHour: string; // ราคาตั้งต้นต่อชั่วโมง
  freeParkingHours: string; // จำนวนชั่วโมงแรกที่ไม่คิดค่าจอด
  exitGraceMinutes: string; // เวลาที่ให้ออกจากที่จอดหลังจ่าย
  recalcOvertime: boolean; // เปิด/ปิดการคิดค่าจอดใหม่เมื่อออกเกินเวลา
  parkingLotRates: Record<string, string>; // ราคาเฉพาะอาคาร แยกด้วย ID อาคาร
};

// สร้างค่าฟอร์มจาก Settings ปัจจุบัน รวมราคาที่กำหนดแยกตามอาคาร
function createDraft(
  settings: Settings,
  parkingLotTypes: readonly ParkingLotType[],
): FeeDraft {
  // สร้าง map ว่างก่อนใส่ราคาของแต่ละอาคาร
  const parkingLotRates: Record<string, string> = {};
  // เดินรายการอาคารปัจจุบัน เพื่อไม่ให้มี field ของอาคารที่ถูกลบแล้ว
  parkingLotTypes.forEach(({ id }) => {
    // อ่านราคาเฉพาะอาคารจาก Settings
    const rate = settings.pricePerHourByParkingLotType[id];
    // แสดงช่องว่างถ้ายังใช้ราคาตั้งต้น; มิฉะนั้นแปลง number เป็นข้อความใน input
    parkingLotRates[id] = rate === undefined ? "" : String(rate);
  });
  // คัดค่าที่บันทึกไว้มาทำเป็น draft สำหรับ controlled inputs
  return {
    pricePerHour: String(settings.pricePerHour),
    freeParkingHours: String(settings.freeParkingHours),
    exitGraceMinutes: String(settings.exitGraceMinutes),
    recalcOvertime: settings.recalcOvertime,
    parkingLotRates,
  };
}

function isValidRate(value: string): boolean {
  // แปลงข้อความจาก input เป็น number สำหรับตรวจเงื่อนไขราคา
  const rate = Number(value);
  return (
    // ปฏิเสธ NaN และ Infinity
    Number.isFinite(rate) &&
    // ราคาต้องมากกว่าศูนย์
    rate > 0 &&
    // อนุญาตทศนิยมได้ไม่เกินสองตำแหน่ง โดยเผื่อ floating-point precision
    Math.abs(Math.round(rate * 100) - rate * 100) < 1e-9
  );
}

function formatMoney(value: number): string {
  // ใช้รูปแบบตัวเลขไทยและแสดงทศนิยมเท่าที่จำเป็น สูงสุดสองตำแหน่ง
  return new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

// แสดงแถวการตั้งค่าที่ใช้รูปแบบไอคอน หัวข้อ และเนื้อหาเหมือนกัน
function SettingRow({
  icon: Icon,
  title,
  required = false,
  children,
}: {
  icon: typeof Wallet; // ไอคอนของหัวข้อแถว
  title: string; // ชื่อการตั้งค่าที่แสดงด้านบน
  required?: boolean; // true เมื่อค่าด้านในเป็นข้อมูลจำเป็น
  children: React.ReactNode; // เนื้อหา input/คำอธิบายของแถวนั้น
}) {
  // วางไอคอนทางซ้ายและเนื้อหาที่ยืดหยุ่นทางขวา
  return (
    <div className="flex items-start gap-3 py-5">
      {/* กรอบไอคอนใช้สีหลักเพื่อให้ทุกแถวมีรูปแบบเดียวกัน */}
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
        <Icon size={20} aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {/* แสดงหัวข้อและเครื่องหมาย * เมื่อแถวถูกกำหนดว่าจำเป็น */}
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
  // เก็บค่าที่กำลังแก้ในฟอร์มแยกจาก store จนกว่าจะกดบันทึก
  // useSettings subscribe กับข้อมูลถาวรที่ผ่าน store กลาง
  const settings = useSettings();
  // รายการอาคารกำหนดว่าต้องแสดง input ราคาแยกกี่รายการ
  const parkingLotTypes = useParkingLotTypes();
  // สร้าง draft ครั้งแรกจาก Settings และอาคารชุดปัจจุบัน
  const [draft, setDraft] = useState(() =>
    createDraft(settings, parkingLotTypes),
  );
  // เก็บข้อความ validation ที่จะแสดงใต้ปุ่มบันทึก
  const [error, setError] = useState("");

  // อัปเดตราคาเฉพาะอาคารโดยคงราคาและ draft field อื่นไว้
  function updateParkingLotRate(id: string, value: string) {
    setDraft((current) => ({
      ...current,
      parkingLotRates: { ...current.parkingLotRates, [id]: value },
    }));
  }

  // แปลงค่า input ที่เป็นข้อความเป็นตัวเลขไว้ตรวจและคำนวณตัวอย่าง
  const price = Number(draft.pricePerHour);
  const freeHours = Number(draft.freeParkingHours);
  const graceMinutes = Number(draft.exitGraceMinutes);
  // ใช้ปิด/เปิดปุ่มบันทึกเมื่อ draft ต่างจาก Settings ที่บันทึกอยู่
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

  // ค่าที่ใช้ตรวจความถูกต้องและสร้างตัวอย่างค่าจอดในหน้าจอ
  // ตัวอย่างคิดจากการจอด 3 ชั่วโมงด้วยราคาตั้งต้นและชั่วโมงฟรีปัจจุบัน
  const example = calculateParkingCharge(180, price, freeHours);
  // ราคาตั้งต้นและราคาเฉพาะอาคารต้องเป็นค่าบวกที่มีทศนิยมไม่เกินสองตำแหน่ง
  const validPrice = isValidRate(draft.pricePerHour);
  // ชั่วโมงฟรีต้องเป็นจำนวนเต็มตั้งแต่ศูนย์
  const validFreeHours = Number.isSafeInteger(freeHours) && freeHours >= 0;
  // เวลาออกหลังชำระต้องเป็นจำนวนนาทีเต็มที่มากกว่าศูนย์
  const validGrace = Number.isSafeInteger(graceMinutes) && graceMinutes > 0;
  // ช่องราคาแยกอาคารอนุญาตให้ว่าง (ใช้ราคาตั้งต้น) หรือมีราคา valid
  const validParkingLotRates = parkingLotTypes.every(({ id }) => {
    const value = draft.parkingLotRates[id] ?? "";
    if (value === "") return true;
    return isValidRate(value);
  });

  // ทิ้งค่าที่กำลังแก้และสร้าง draft ใหม่จากค่าที่บันทึกอยู่
  function cancel() {
    setDraft(createDraft(settings, parkingLotTypes));
    setError("");
  }

  // ตรวจทุกช่องก่อนบันทึก แล้วสร้างรายละเอียดเฉพาะค่าที่มีการเปลี่ยน
  function save() {
    // หยุดการบันทึกทันทีเมื่อ field ใด field หนึ่งไม่ผ่าน validation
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

    // แปลงเฉพาะช่องราคาที่ไม่ว่างเป็น number; ช่องว่างจะไม่สร้าง entry
    const pricePerHourByParkingLotType: Record<string, number> = {};
    parkingLotTypes.forEach(({ id }) => {
      const value = draft.parkingLotRates[id] ?? "";
      if (value !== "") pricePerHourByParkingLotType[id] = Number(value);
    });

    // สร้าง Settings ชุดใหม่โดยเก็บค่าที่ไม่ได้อยู่ในฟอร์มไว้เหมือนเดิม
    const next = {
      ...settings,
      pricePerHour: price,
      pricePerHourByParkingLotType,
      freeParkingHours: freeHours,
      exitGraceMinutes: graceMinutes,
      recalcOvertime: draft.recalcOvertime,
    };
    // รวมรายละเอียด before/after สำหรับ Audit เฉพาะ field ที่เปลี่ยน
    const changes: { field: string; before: string; after: string }[] = [];
    // บันทึกราคาตั้งต้นใน log เมื่อค่าต่างจากค่าปัจจุบัน
    if (settings.pricePerHour !== price) {
      changes.push({
        field: "ราคาต่อชั่วโมง (ค่าตั้งต้น)",
        before: `${formatMoney(settings.pricePerHour)} บาท`,
        after: `${formatMoney(price)} บาท`,
      });
    }
    // ตรวจราคาอาคารทีละรายการ; undefined หมายถึงใช้ราคาตั้งต้น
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
    // บันทึกจำนวนชั่วโมงฟรีเมื่อมีการเปลี่ยน
    if (settings.freeParkingHours !== freeHours) {
      changes.push({
        field: "ชั่วโมงที่จอดฟรี",
        before: `${settings.freeParkingHours} ชั่วโมง`,
        after: `${freeHours} ชั่วโมง`,
      });
    }
    // บันทึกเวลาออกหลังชำระเมื่อมีการเปลี่ยน
    if (settings.exitGraceMinutes !== graceMinutes) {
      changes.push({
        field: "เวลาออกหลังชำระ",
        before: `${settings.exitGraceMinutes} นาที`,
        after: `${graceMinutes} นาที`,
      });
    }
    // บันทึกสถานะสวิตช์เป็นข้อความอ่านง่ายแทนค่า boolean
    if (settings.recalcOvertime !== draft.recalcOvertime) {
      changes.push({
        field: "คิดค่าจอดใหม่เมื่อออกเกินเวลา",
        before: settings.recalcOvertime ? "เปิด" : "ปิด",
        after: draft.recalcOvertime ? "เปิด" : "ปิด",
      });
    }

    // persist ค่าผ่าน Settings store กลาง
    setSettings(next);
    // ลง Audit Log โดยแนบรายการค่าก่อนและหลัง
    logSettingsAction({
      actor,
      role,
      action: "แก้ไข",
      detail: "แก้ไขค่าจอดและการชำระเงิน",
      target: "System Settings · ค่าจอดและการชำระเงิน",
      title: "แก้ไขค่าจอดและการชำระเงิน",
      changes,
    });
    // เปลี่ยน draft ให้ตรงกับค่าที่เพิ่งบันทึก
    setDraft(createDraft(next, parkingLotTypes));
    // ล้างข้อความผิดพลาดที่อาจค้างจากการแก้ก่อนหน้า
    setError("");
    // แจ้ง parent ให้แสดง toast ยืนยัน
    onSaved();
  }

  // JSX ด้านล่างแสดงฟอร์มและตัวอย่างจาก draft; ไม่มีการเขียน store ระหว่างพิมพ์
  // ด้านซ้ายเป็นฟอร์มจริง ส่วนด้านขวาคำนวณตัวอย่างจากค่าที่กำลังกรอก
  return (
    <div className="flex flex-col items-start gap-4 lg:flex-row">
      {/* การ์ดหลักรวมค่าจอดที่ผู้ดูแลแก้ไขและปุ่มบันทึก */}
      <section className="w-full min-w-0 overflow-hidden rounded-xl border border-line bg-surface lg:flex-1">
        {/* ชื่อแท็บและสรุปหน้าที่ของการตั้งค่านี้ */}
        <header className="border-b border-line px-5 py-4">
          <h2 className="text-h3 font-semibold text-fg">
            ค่าจอดและการชำระเงิน
          </h2>
          <p className="mt-1 text-label text-fg-3">
            ใช้กำหนดค่าจอดและสร้าง PromptPay QR ให้ผู้ใช้สแกนจ่าย
          </p>
        </header>

        {/* แต่ละ SettingRow คั่นด้วยเส้นแบ่งและเรียงตามลำดับการตั้งค่า */}
        <div className="divide-y divide-line px-5">
          {/* ราคาเริ่มต้นจะถูกใช้เมื่ออาคารนั้นไม่ได้กำหนดราคาเฉพาะ */}
          <SettingRow
            icon={Wallet}
            title="ราคาต่อชั่วโมง (ค่าตั้งต้น)"
            required
          >
            <p className="text-label text-fg-3">
              ใช้กับทุกประเภทที่ไม่ได้กำหนดราคาแยก
            </p>
            <div className="flex items-center">
              {/* input ราคาเก็บเป็นข้อความใน draft; min/step ช่วยกำหนดปุ่ม spinner ของ browser */}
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

          {/* แสดงช่องราคาแยกตามรายการอาคารปัจจุบัน */}
          <SettingRow icon={Building2} title="ค่าจอดแยกตามประเภทลานจอด">
            <p className="text-label text-fg-3">
              เว้นว่างเพื่อใช้ราคาตั้งต้น · กำหนดได้เป็นรายประเภทลานจอด
            </p>
            <div className="flex flex-col divide-y divide-line rounded-lg border border-line">
              {parkingLotTypes.map(({ id, name }) => {
                // ช่องที่เว้นว่างหมายถึงใช้ราคาตั้งต้น ไม่ใช่ข้อมูลผิด
                const value = draft.parkingLotRates[id] ?? "";
                // ตรวจราคาเฉพาะช่องนี้เพื่อแสดงสถานะ error ใต้ input
                const valid = value === "" || isValidRate(value);
                // ใช้ ID อาคารที่ไม่ซ้ำเป็น key เพื่อให้ React จับคู่แถวได้ถูกต้อง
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
                      {/* value ว่างแสดง placeholder ราคาตั้งต้น; onChange อัปเดตเฉพาะอาคารนี้ */}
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

          {/* ชั่วโมงฟรีหักออกจากเวลาจอดก่อนคำนวณชั่วโมงที่เรียกเก็บ */}
          <SettingRow icon={Gift} title="จำนวนชั่วโมงที่จอดฟรี">
            <p className="text-label text-fg-3">
              ฟรีตามจำนวนชั่วโมงแรกของการจอดแต่ละครั้ง
              หลังจากนั้นคิดค่าจอดตามชั่วโมงที่เกิน
            </p>
            <div className="flex items-center">
              {/* min=0 และ step=1 สื่อว่ารับจำนวนเต็มไม่ติดลบ; validation ยืนยันซ้ำก่อน save */}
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

          {/* เวลาที่ผู้ใช้มีให้ออกจากที่จอดหลังการชำระ */}
          <SettingRow
            icon={Clock3}
            title="เวลาออกจากที่จอดหลังชำระเงิน"
            required
          >
            <p className="text-label text-fg-3">
              หลังสแกนจ่าย QR แล้ว ผู้ใช้ต้องออกจากที่จอดภายในเวลานี้
              หากเกินเวลา ประตูจะไม่เปิดจนกว่าจะชำระส่วนที่เกิน
            </p>
            <div className="flex items-center">
              {/* รับเฉพาะจำนวนนาทีเต็มที่มากกว่าศูนย์ */}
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

          {/* สวิตช์ควบคุมว่าจะคิดค่าจอดใหม่เมื่อรถออกเกินเวลาผ่อนผันหรือไม่ */}
          <div className="flex items-start gap-3 py-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
              <RotateCw size={20} aria-hidden />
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
            {/* role=switch และ aria-checked ประกาศชนิดและสถานะให้ screen reader */}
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

        {/* Footer แสดงข้อความ Audit, error และปุ่มยกเลิก/บันทึก */}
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
            {/* ยกเลิกได้เมื่อ draft แตกต่างจากค่าที่เก็บใน Settings */}
            <Button variant="secondary" onClick={cancel} disabled={!changed}>
              ยกเลิก
            </Button>
            {/* บันทึกได้เมื่อมีการเปลี่ยนแปลง; save จะตรวจค่าทุกช่องซ้ำอีกครั้ง */}
            <Button onClick={save} disabled={!changed}>
              บันทึก
            </Button>
          </div>
        </footer>
      </section>

      {/* การ์ดตัวอย่างคำนวณจากการจอด 3 ชั่วโมงด้วยค่าที่กรอกอยู่ */}
      <section className="w-full overflow-hidden rounded-xl border border-line bg-surface lg:w-100 lg:shrink-0">
        <header className="border-b border-line px-5 py-4">
          <h2 className="text-h3 font-semibold text-fg">
            ตัวอย่างจากค่าที่ตั้งไว้
          </h2>
        </header>
        <div className="flex flex-col gap-5 p-5">
          {/* แสดงยอดที่ต้องจ่ายหรือยอดตัวอย่างไม่ได้เมื่อค่าที่จำเป็นยังไม่ถูกต้อง */}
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
