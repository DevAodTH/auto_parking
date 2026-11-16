"use client";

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
import {
  Check,
  ChevronDown,
  Coins,
  Info,
  MapPin,
  Search,
  SquareParking,
  TriangleAlert,
} from "lucide-react";

import { Button } from "@/components/tailgrids/core/button";
import { Input } from "@/components/tailgrids/core/input";
import {
  formatMoney,
  PayPaymentStepper,
  THAI_PROVINCES,
  useCurrentDateTime,
} from "@/components/functions";
import { siteConfig } from "@/config/site";
import { useCustomerSessions } from "@/db/customer/customer-store";
import type { Payment } from "@/db/payments/payments";
import { usePayments } from "@/db/payments/payments-store";
import { useSettings } from "@/db/settings/settings";
import { isParked, type Session } from "@/db/sessions/sessions";
import { cn } from "@/utils/cn";

// ทำให้ทะเบียนที่ลูกค้ากรอกเทียบกับทะเบียนใน session ได้ แม้เว้นวรรคต่างกัน
function normalizePlate(value: string): string {
  return value.replace(/\s+/g, "").toLocaleUpperCase("th-TH");
}

// แสดงโลโก้สาขาจาก Settings; ถ้าไม่มีโลโก้ให้ใช้ไอคอนจอดรถแทน
function BrandMark({ logo }: { logo: string | null }) {
  return (
    <span className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-primary text-on-primary">
      {logo ? (
        <Image src={logo} alt="logo" fill unoptimized sizes="64px" className="object-contain" />
      ) : (
        <SquareParking size={36} aria-hidden />
      )}
    </span>
  );
}

// Combobox ควบคุมค่าจาก PaySearchView และใช้รายชื่อจังหวัดที่กำหนดไว้เท่านั้น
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
        <MapPin size={20} className="shrink-0 text-fg-3" aria-hidden />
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
          <ChevronDown size={20} aria-hidden />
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
              <Search size={20} aria-hidden />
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
                  {isSelected && <Check size={18} aria-hidden />}
                </>
              )}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  );
}

// หน้าค้นหาใช้ session รถ, payment และ Settings จาก hooks ฝั่ง client
export function PaySearchView() {
  const router = useRouter();
  const settings = useSettings(); // ชื่อ/โลโก้สาขาและอัตราค่าจอดจาก Settings
  const sessions = useCustomerSessions(); // seed รถลูกค้ารวมกับ session ที่สร้างระหว่างใช้งาน
  const payments = usePayments(); // รายการชำระจาก seed และ payment store ใน browser
  const { time } = useCurrentDateTime(); // เวลาปัจจุบันสำหรับแถบหัวหน้า
  const [plate, setPlate] = useState(""); // ทะเบียนที่ลูกค้ากรอก
  const [province, setProvince] = useState(""); // จังหวัดที่เลือกจริง; ว่างจนกว่าจะเลือกรายการ
  const [provinceInput, setProvinceInput] = useState(""); // ข้อความชั่วคราวที่ใช้ค้นหารายชื่อจังหวัด
  const [searchAttempted, setSearchAttempted] = useState(false); // true เฉพาะเมื่อค้นแล้วไม่พบรถ

  // ส่ง ID รถและ step ไป route คงที่; ถ้าจ่ายแล้วจะพาไปสถานะชำระแล้วพร้อมเวลาจ่ายล่าสุด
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
    router.push(`/pay/checkout?${params.toString()}`);
  }

  // ค้นรถที่ยังจอดด้วยทะเบียน/จังหวัดตรงกัน; รถที่จ่ายแล้วเปิดรายละเอียดสถานะชำระได้
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // ตัดช่องว่างจากทะเบียนก่อนเทียบกับทะเบียนใน session
    const normalizedPlate = normalizePlate(plate);
    // ป้องกันการค้นหาจากการ submit โดยตรงเมื่อช่องข้อมูลยังไม่ครบ
    if (!normalizedPlate || !province) return;

    const matchingSession = sessions.find(
      (session) =>
        isParked(session) &&
        session.entryAt.trim() !== "" &&
        normalizePlate(session.plate) === normalizedPlate &&
        session.province === province,
    );

    if (matchingSession) {
      // เลือกรายการจ่ายล่าสุด เพื่อให้หน้า checkout แสดงเวลาออกจากเวลาชำระที่ถูกต้อง
      // ไล่ดูรายการจ่ายของรถคันนี้ แล้วเก็บรายการล่าสุดไว้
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

      // พบรถที่ตรงกันเพียงรายการเดียว; ถ้าจ่ายแล้วไปแสดงสถานะเดิมแทนข้อความไม่พบรถ
      startCheckout(matchingSession, latestPayment);
      return;
    }

    // เก็บเฉพาะสถานะไม่พบ โดยไม่แสดงข้อมูลรถคันอื่นที่ทะเบียนใกล้เคียง
    setSearchAttempted(true);
  }

  // การแก้ทะเบียนทำให้ผล "ไม่พบ" จากคำค้นก่อนหน้าไม่เกี่ยวข้องแล้ว
  function updatePlate(value: string) {
    setPlate(value);
    setSearchAttempted(false);
  }

  // การพิมพ์จังหวัดยังไม่ถือว่าเลือกจังหวัด จึงล้างค่าที่เลือกไว้ก่อน
  function updateProvinceInput(value: string) {
    setProvinceInput(value);
    setProvince("");
    setSearchAttempted(false);
  }

  // บันทึกเฉพาะจังหวัดที่ผู้ใช้เลือกจากรายการที่กำหนดไว้
  function selectProvince(value: string) {
    setProvince(value);
    setProvinceInput(value);
    setSearchAttempted(false);
  }

  // ปิดปุ่มค้นหาจนกว่าจะมีทะเบียนและจังหวัดที่เลือกครบ
  const canSearch = Boolean(plate.trim() && province);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[480px] flex-1 flex-col bg-page">
      {/* Header ใช้แบรนด์จาก config, โลโก้/ชื่อสาขาจาก Settings และเวลาปัจจุบัน */}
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

      {/* แสดงลำดับขั้นตอนของ Customer โดยเน้นขั้นค้นหาซึ่งเป็นหน้าปัจจุบัน */}
      <PayPaymentStepper current={1} showCompletedChecks={false} />

      {/* เนื้อหาหลักประกอบด้วยคำอธิบาย ฟอร์มค้นหา และคำแนะนำเมื่อค้นหาไม่พบ */}
      <main className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-5">
        <section className="flex flex-col gap-4">
          <h2 className="text-h2 font-bold text-fg">ชำระค่าจอดรถ</h2>
          <p className="text-lead text-fg-2">
            กรอกทะเบียนรถเพื่อค้นหาข้อมูลการจอดและชำระค่าจอด ไม่ต้องติดตั้งแอป
          </p>
        </section>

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
                <TriangleAlert size={18} className="shrink-0" aria-hidden />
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

        <aside
          className={cn(
            "flex flex-col gap-2 rounded-2xl border p-4.5",
            searchAttempted
              ? "border-warning bg-warning-soft"
              : "border-line bg-surface",
          )}
        >
          <div className="flex items-center gap-2.5">
            <Info
              size={20}
              className={cn(
                "shrink-0",
                searchAttempted ? "text-warning" : "text-primary",
              )}
              aria-hidden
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

      {/* อัตราค่าจอดและชั่วโมงฟรีอ่านจาก Settings; ไม่แสดงส่วนชั่วโมงฟรีเมื่อเป็นศูนย์ */}
      <footer className="flex items-center justify-center gap-2 px-5 pb-5 pt-2 text-center text-lead text-fg-3">
        <Coins size={18} className="shrink-0" aria-hidden />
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
