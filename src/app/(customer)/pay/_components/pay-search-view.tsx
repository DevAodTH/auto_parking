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
import { THAI_PROVINCES, useCurrentDateTime } from "@/components/functions";
import { siteConfig } from "@/config/site";
import { useCustomerSessions } from "@/db/customer/customer-store";
import { useSettings } from "@/db/settings/settings";
import { isParked, type Session } from "@/db/sessions/sessions";
import { cn } from "@/utils/cn";
import { newSessionId } from "@/utils/id";

function normalizePlate(value: string): string {
  return value.replace(/\s+/g, "").toLocaleUpperCase("th-TH");
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function BrandMark({ logo }: { logo: string | null }) {
  return (
    <span className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-primary text-on-primary">
      {logo ? (
        <Image src={logo} alt="" fill unoptimized sizes="64px" className="object-contain" />
      ) : (
        <SquareParking size={36} aria-hidden />
      )}
    </span>
  );
}

function ProvinceCombobox({
  province,
  inputValue,
  error,
  onInputChange,
  onSelectionChange,
}: {
  province: string;
  inputValue: string;
  error: boolean;
  onInputChange: (value: string) => void;
  onSelectionChange: (value: string) => void;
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

export function PaySearchView({ query }: { query: string }) {
  const router = useRouter();
  const settings = useSettings();
  const sessions = useCustomerSessions();
  const { time } = useCurrentDateTime();
  const [plate, setPlate] = useState(query);
  const [province, setProvince] = useState("");
  const [provinceInput, setProvinceInput] = useState("");
  const [searchAttempted, setSearchAttempted] = useState(false);

  const notFound = searchAttempted;

  function startCheckout(session: Session, searchQuery: string) {
    const customerSessionId = newSessionId();
    const reference = `PK-26-10-${customerSessionId.replaceAll("-", "").slice(-4).toUpperCase()}`;
    const params = new URLSearchParams({
      vehicle: session.id,
      q: searchQuery,
      step: "detail",
      ref: reference,
    });
    router.push(`/pay/${customerSessionId}?${params.toString()}`);
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedPlate = normalizePlate(plate);
    if (!normalizedPlate || !province) return;

    const matchingSession = sessions.find(
      (session) =>
        isParked(session) &&
        normalizePlate(session.plate) === normalizedPlate &&
        session.province === province,
    );

    if (matchingSession) {
      startCheckout(matchingSession, plate.trim());
      return;
    }

    setSearchAttempted(true);
  }

  function updatePlate(value: string) {
    setPlate(value);
    setSearchAttempted(false);
  }

  function updateProvinceInput(value: string) {
    setProvinceInput(value);
    setProvince("");
    setSearchAttempted(false);
  }

  function selectProvince(value: string) {
    setProvince(value);
    setProvinceInput(value);
    setSearchAttempted(false);
  }

  const canSearch = Boolean(plate.trim() && province);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[480px] flex-1 flex-col bg-page">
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

      <nav aria-label="ขั้นตอนการชำระค่าจอดรถ" className="px-5 pt-3.5">
        <ol className="flex items-center">
          {["ค้นหา", "ตรวจสอบ", "ชำระ"].map((step, index, steps) => (
            <li
              key={step}
              className={cn(
                "flex min-w-0 items-center gap-2",
                index < steps.length - 1 && "flex-1",
              )}
            >
              <span
                aria-current={index === 0 ? "step" : undefined}
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full text-label font-bold",
                  index === 0
                    ? "bg-primary text-on-primary"
                    : "bg-surface text-fg-3",
                )}
              >
                {index + 1}
              </span>
              <span
                className={cn(
                  "shrink-0 text-lead",
                  index === 0 ? "font-semibold text-fg" : "text-fg-3",
                )}
              >
                {step}
              </span>
              {index < steps.length - 1 && (
                <span className="mx-1 h-0.5 min-w-2 flex-1 rounded-xs bg-line" />
              )}
            </li>
          ))}
        </ol>
      </nav>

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
              aria-invalid={notFound || undefined}
              aria-describedby={notFound ? "search-error" : "plate-hint"}
              error={notFound}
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
              error={notFound}
              onInputChange={updateProvinceInput}
              onSelectionChange={selectProvince}
            />
            {notFound && (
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
            notFound
              ? "border-warning bg-warning-soft"
              : "border-line bg-surface",
          )}
        >
          <div className="flex items-center gap-2.5">
            <Info
              size={20}
              className={cn(
                "shrink-0",
                notFound ? "text-warning" : "text-primary",
              )}
              aria-hidden
            />
            <h3 className="text-h3 font-semibold text-fg">
              {notFound ? "ไม่พบข้อมูลรถ" : "หาไม่เจอหรือมีปัญหา?"}
            </h3>
          </div>
          <p className="text-lead text-fg-2">
            ตรวจสอบทะเบียนและจังหวัดอีกครั้ง หรือชำระที่ตู้ Kiosk ทางออก
            ระบบจะอ่านป้ายและแสดงค่าจอดให้อัตโนมัติ
          </p>
        </aside>
      </main>

      <footer className="flex items-center justify-center gap-2 px-5 pb-5 pt-2 text-center text-lead text-fg-3">
        <Coins size={18} className="shrink-0" aria-hidden />
        <span>
          อัตราค่าจอด {formatMoney(settings.pricePerHour)} บาท/ชม. ·
          {settings.freeParkingHours > 0
            ? ` จอดฟรี ${settings.freeParkingHours} ชั่วโมงแรก ·`
            : ""}{" "}
          ปัดเศษขึ้นเป็นชั่วโมง
        </span>
      </footer>
    </div>
  );
}
