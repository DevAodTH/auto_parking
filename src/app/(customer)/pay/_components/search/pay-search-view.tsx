"use client";

/**
 * หน้าค้นหาทะเบียน/จังหวัดตาม Customer frames 17, 17.1, 17.2 และจังหวัด 17.14–17.15
 * ตัวเลือกจังหวัดมาจาก THAI_PROVINCES; รถมาจาก useSessions() (seed รวม runtime sessions)
 * Payments/Settings stores ใช้เปิดสถานะจ่ายล่าสุดและแสดงชื่อสาขา/อัตราค่าจอด
 * ค้นด้วยทะเบียนและจังหวัดที่ตรงกันทั้งคู่ เพื่อไม่เปิดเผยรถคันอื่นที่ทะเบียนคล้ายกัน
 * useSessions/usePayments/useSettings อ่านผ่าน domain stores ที่ใช้ key
 * autoparking:v1:sessions, autoparking:v1:payments และ autoparking:v1:settings;
 * หน้านี้เป็นผู้ค้น/นำทางเท่านั้น การสร้าง payment หรือเปลี่ยน session ทำผ่าน action ของ DB
 * และไม่มีการอ่าน localStorage โดยตรงใน component
 */
import "bootstrap-icons/font/bootstrap-icons.css";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  Button as AriaButton,
  ComboBox,
  Group,
  Input as AriaInput,
  ListBox,
  ListBoxItem,
  Popover,
} from "react-aria-components";
import { Search } from "lucide-react";

import { Button } from "@/components/tailgrids/core/button";
import { Input } from "@/components/tailgrids/core/input";
import {
  formatMoney,
  PayPaymentStepper,
  THAI_PROVINCES,
  useCurrentDateTime,
} from "@/components/functions";
import { siteConfig } from "@/config/site";
import { useSessions } from "@/db/sessions/sessions-store";
import type { Payment } from "@/db/payments/payments";
import { usePayments } from "@/db/payments/payments-store";
import { useSettings } from "@/db/settings/settings";
import { isParked, type Session } from "@/db/sessions/sessions";
import { cn } from "@/utils/cn";
import { normalizePlate } from "@/utils/plate";

// แสดงโลโก้สาขาจาก Settings; ถ้าไม่มีไฟล์โลโก้ ใช้สัญลักษณ์จอดรถแทน
function BrandMark({ logo }: { logo: string | null }) {
  return (
    <span className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-primary text-on-primary">
      {logo ? (
        <Image src={logo} alt="logo" fill unoptimized sizes="64px" className="object-contain" />
      ) : (
        <i className="bi bi-p-square-fill text-h1 leading-none" aria-hidden="true" />
      )}
    </span>
  );
}

// ComboBox ใช้รายการจังหวัดคงที่; ข้อความที่พิมพ์เป็นตัวกรอง ไม่ถือเป็นจังหวัดจนกว่าจะเลือก
function ProvinceCombobox({
  province,
  inputValue,
  error,
  onInputChange,
  onSelectionChange,
}: {
  province: string; // จังหวัดที่ลูกค้าเลือกจากรายการ 77 จังหวัด
  inputValue: string; // ข้อความในช่อง ใช้กรองรายการก่อนเลือกจังหวัด
  error: boolean; // สถานะไม่พบรถ ใช้แสดงกรอบผิดพลาดของช่อง
  onInputChange: (value: string) => void; // แจ้ง parent เมื่อเริ่มพิมพ์ค้นหาจังหวัด
  onSelectionChange: (value: string) => void; // แจ้ง parent เมื่อเลือกจังหวัดจากรายการ
}) {
  // ส่งค่าที่เลือกจริงเท่านั้นให้ parent; ค่าที่พิมพ์เองยังไม่ผ่านการเลือกจากรายการ
  return (
    <ComboBox
      aria-label="จังหวัด"
      selectedKey={province || null}
      inputValue={inputValue}
      onInputChange={onInputChange}
      onSelectionChange={(key) =>
        onSelectionChange(typeof key === "string" ? key : "")
      }
      allowsEmptyCollection
      className="w-full"
    >
      <Group
        className={cn(
          "flex h-14 items-center gap-2.5 rounded-xl border bg-surface px-4 text-h3 focus-within:ring-1",
          error
            ? "border-danger ring-1 ring-danger focus-within:border-danger focus-within:ring-danger"
            : "border-line focus-within:border-focus focus-within:ring-focus",
        )}
      >
        <i className="bi bi-geo-alt shrink-0 text-h3 leading-none text-fg-3" aria-hidden="true" />
        <AriaInput
          id="province"
          aria-label="จังหวัด"
          aria-invalid={error || undefined}
          placeholder="เลือกหรือพิมพ์ค้นหาจังหวัด"
          className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-fg-3"
        />
        <AriaButton
          aria-label="แสดงรายชื่อจังหวัด"
          className="grid size-8 shrink-0 place-items-center text-fg-3 outline-none"
        >
          <i className="bi bi-chevron-down text-h3 leading-none" aria-hidden="true" />
        </AriaButton>
      </Group>
      <Popover
        placement="bottom"
        offset={6}
        style={{ width: "var(--trigger-width)" }}
        className="z-40 rounded-pop border border-line bg-surface px-2 py-2.5 shadow-pop"
      >
        <ListBox
          aria-label="รายชื่อจังหวัด"
          items={THAI_PROVINCES}
          renderEmptyState={() => (
            <div className="flex min-h-26 flex-col items-center justify-center gap-2 text-fg-3">
              <i className="bi bi-search text-h3 leading-none" aria-hidden="true" />
              <span className="text-control">ไม่พบจังหวัดที่ค้นหา</span>
            </div>
          )}
          className="max-h-68 overflow-y-auto outline-none"
        >
          {(item) => (
            <ListBoxItem
              id={item}
              textValue={item}
              className={({ isSelected, isFocused }) =>
                cn(
                  "flex h-11 cursor-default items-center gap-2.5 rounded-lg px-3 text-title outline-none",
                  isSelected
                    ? "bg-primary-soft font-semibold text-primary"
                    : "text-fg",
                  isFocused && !isSelected && "bg-subtle",
                )
              }
            >
              {({ isSelected }) => (
                <>
                  <span className="flex-1">{item}</span>
                  {isSelected && <i className="bi bi-check-lg text-title leading-none" aria-hidden="true" />}
                </>
              )}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  );
}
export function PaySearchView() {
  // router เปลี่ยนไป checkout โดยพก session ID และ payment state ไว้ใน query string
  const router = useRouter();
  // Settings แสดงชื่อ/โลโก้สาขาและข้อมูลราคาใน footer
  const settings = useSettings(); // ชื่อ/โลโก้สาขาและอัตราค่าจอดจาก Settings
  // session รวม Customer seed กับรายการที่สร้างใน browser ระหว่าง demo
  const sessions = useSessions(); // seed รถลูกค้ารวมกับ session ที่สร้างระหว่างใช้งาน
  // ใช้ payment ล่าสุดของ session ที่พบ เพื่อเปิดหน้า checkout ในสถานะที่ถูกต้อง
  const payments = usePayments(); // รายการชำระจาก seed และ payment store ใน browser
  // เวลาแถบหัวหน้าแสดงจากนาฬิกา client
  const { time } = useCurrentDateTime(); // เวลาปัจจุบันสำหรับแถบหัวหน้า
  // plate/province เป็นค่าค้นหา; province แยกจาก provinceInput เพื่อรับเฉพาะตัวเลือกที่ถูกต้อง
  const [plate, setPlate] = useState(""); // ทะเบียนที่ลูกค้ากรอก
  const [province, setProvince] = useState(""); // จังหวัดที่เลือกจริง; ว่างจนกว่าจะเลือกรายการ
  const [provinceInput, setProvinceInput] = useState(""); // ข้อความชั่วคราวที่ใช้ค้นหารายชื่อจังหวัด
  // แสดงข้อผิดพลาดหลัง submit ที่มีข้อมูลครบแต่ไม่พบรถเท่านั้น
  const [searchAttempted, setSearchAttempted] = useState(false); // true เฉพาะเมื่อค้นแล้วไม่พบรถ

  // เปิด checkout ด้วย session ID; ถ้ามี payment ให้แนบ reference และเวลาจ่ายล่าสุดไปใน URL
  function startCheckout(
    session: Session,
    payment?: Pick<Payment, "ref" | "paidAt">,
  ) {
    const params = new URLSearchParams({
      vehicle: session.id,
      step: "detail",
    });
    if (payment) {
      params.set("state", "paid");
      params.set("ref", payment.ref);
      params.set("paidAt", payment.paidAt.replace(" ", "T"));
    }
    // เก็บทะเบียนไว้ใน URL ไม่ได้; ใช้ ID session เพื่อไม่เปิดเผยทะเบียนเป็น path identifier
    router.push(`/pay/checkout?${params.toString()}`);
  }

  // ค้นหาเฉพาะรถที่ยังจอดอยู่ โดยทะเบียนและจังหวัดต้องตรงกันทั้งคู่
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedPlate = normalizePlate(plate);
    if (!normalizedPlate || !province) return;

    const matchingSession = sessions.find(
      (session) =>
        isParked(session) &&
        session.entryAt.trim() !== "" &&
        normalizePlate(session.plate) === normalizedPlate &&
        session.province === province,
    );

    if (matchingSession) {
      // หา payment ล่าสุดของรถคันนี้; เวลาเป็นตัวหลักและ reference ใช้ตัดสินกรณีเวลาเท่ากัน
      let latestPayment: Pick<Payment, "ref" | "paidAt"> | undefined;
      for (const payment of payments) {
        if (payment.sessionId !== matchingSession.id) continue;

        const isLater =
          !latestPayment ||
          payment.paidAt.localeCompare(latestPayment.paidAt) > 0 ||
          (payment.paidAt === latestPayment.paidAt &&
            payment.ref.localeCompare(latestPayment.ref) > 0);

        if (isLater) latestPayment = payment;
      }
      startCheckout(matchingSession, latestPayment);
      return;
    }
    // แจ้งเพียงว่าไม่พบค่าที่ผู้ใช้กรอก ไม่เปิดเผยว่ามีทะเบียนคล้ายกันหรือรถคันอื่นหรือไม่
    setSearchAttempted(true);
  }

  // เมื่อแก้ทะเบียน ให้ล้าง error จากผลค้นหารอบก่อน
  function updatePlate(value: string) {
    setPlate(value);
    setSearchAttempted(false);
  }

  // การพิมพ์จังหวัดทำให้ค่าที่เลือกเดิมใช้ไม่ได้ จึงบังคับให้เลือกจากรายการใหม่
  function updateProvinceInput(value: string) {
    setProvinceInput(value);
    setProvince("");
    setSearchAttempted(false);
  }

  // เมื่อเลือกจากผลลัพธ์ ให้บันทึกทั้งค่าจังหวัดที่ใช้ค้นหาและข้อความในช่อง
  function selectProvince(value: string) {
    setProvince(value);
    setProvinceInput(value);
    setSearchAttempted(false);
  }

  // ปุ่มค้นหาเปิดใช้งานเมื่อมีทะเบียนและเลือกจังหวัดจากรายการแล้วเท่านั้น
  const canSearch = Boolean(plate.trim() && province);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[480px] flex-1 flex-col bg-page">

      {/* Header อ่านชื่อ/โลโก้จาก Settings ส่วนชื่อแบรนด์มาจาก site config */}
      <header className="shrink-0 border-b border-line bg-surface px-5">
        <div className="flex h-11 items-center justify-between text-control">
          <span className="font-semibold tabular-nums text-fg">{time.slice(0, 5)}</span>
          <span className="text-fg-3">autoparking.co/pay</span>
        </div>
        <div className="flex items-center gap-3 pb-3">
          <BrandMark logo={settings.branchLogo} />
          <div className="min-w-0">
            <h1 className="truncate text-h2 font-bold leading-tight text-fg">
              {siteConfig.brandName}
            </h1>
            <p className="truncate text-lead text-fg-3">
              {settings.branchName} · ชำระค่าจอดรถ
            </p>
          </div>
        </div>
      </header>


      <PayPaymentStepper current={1} showCompletedChecks={false} />


      <main className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-5">
        <section className="flex flex-col gap-4">
          <h2 className="text-h2 font-bold text-fg">ชำระค่าจอดรถ</h2>
          <p className="text-lead text-fg-2">
            กรอกทะเบียนรถเพื่อค้นหาข้อมูลการจอดและชำระค่าจอด ไม่ต้องติดตั้งแอป
          </p>
        </section>

        {/* ฟอร์มรับทะเบียนกับจังหวัด; search เป็นจุดเดียวที่ค้น session และนำทาง */}
        <form onSubmit={search} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plate" className="text-body font-medium text-fg">
              ทะเบียนรถ
            </label>
            <Input
              id="plate"
              name="plate"
              size="lg"
              icon={Search}
              autoComplete="off"
              placeholder="เช่น กข 1234"
              value={plate}
              onChange={(event) => updatePlate(event.target.value)}
              aria-invalid={searchAttempted || undefined}
              aria-describedby={searchAttempted ? "search-error" : "plate-hint"}
              error={searchAttempted}
              className="bg-surface"
            />
            <p id="plate-hint" className="text-control text-fg-3">
              ใส่หมวดอักษรและตัวเลข เว้นวรรคหรือไม่ก็ได้
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="province" className="text-body font-medium text-fg">
              จังหวัด
            </label>
            <ProvinceCombobox
              province={province}
              inputValue={provinceInput}
              error={searchAttempted}
              onInputChange={updateProvinceInput}
              onSelectionChange={selectProvince}
            />
            {searchAttempted && (
              <p
                id="search-error"
                role="alert"
                className="flex items-center gap-1.5 text-control font-medium text-danger"
              >
                <i className="bi bi-exclamation-triangle-fill shrink-0 text-title leading-none" aria-hidden="true" />
                ไม่พบรถทะเบียน {plate.trim()} จังหวัด{province} ในที่จอดตอนนี้
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            icon={Search}
            disabled={!canSearch}
            className="mt-1 w-full shadow-primary"
          >
            ค้นหารถ
          </Button>
        </form>

        {/* ข้อความผิดพลาดไม่บอกข้อมูลรถอื่น เพื่อรักษาความเป็นส่วนตัว */}
        <aside
          className={cn(
            "flex flex-col gap-2 rounded-2xl border p-4.5",
            searchAttempted
              ? "border-warning bg-warning-soft"
              : "border-line bg-surface",
          )}
        >
          <div className="flex items-center gap-2.5">
            <i
              className={cn(
                "bi bi-info-circle shrink-0 text-h3 leading-none",
                searchAttempted ? "text-warning" : "text-primary",
              )}
              aria-hidden="true"
            />
            <h3 className="text-h3 font-semibold text-fg">
              {searchAttempted ? "ไม่พบข้อมูลรถ" : "หาไม่เจอหรือมีปัญหา?"}
            </h3>
          </div>
          <p className="text-lead text-fg-2">
            ตรวจสอบทะเบียนและจังหวัดอีกครั้ง หรือชำระที่ตู้ Kiosk ทางออก
            ระบบจะอ่านป้ายและแสดงค่าจอดให้อัตโนมัติ
          </p>
        </aside>
      </main>


      {/* ราคาและชั่วโมงฟรีอ่านจาก Settings เพื่อให้ลูกค้าเห็นกติกาที่ใช้คิดยอด */}
      <footer className="flex items-center justify-center gap-2 px-5 pb-5 pt-2 text-center text-lead text-fg-3">
        <i className="bi bi-coin shrink-0 text-title leading-none" aria-hidden="true" />
        <span>
          อัตราค่าจอด {formatMoney(settings.pricePerHour, "auto")} บาท/ชม. ·
          {settings.freeParkingHours > 0
            ? ` จอดฟรี ${settings.freeParkingHours} ชั่วโมงแรก ·`
            : ""}{" "}
          ปัดเศษขึ้นเป็นชั่วโมง
        </span>
      </footer>
    </div>
  );
}
