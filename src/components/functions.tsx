"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import type { Session } from "@/db/sessions/sessions";
import { cn } from "@/utils/cn";

export type CurrentDateTime = {
  date: string;
  time: string;
  now: Date | null;
};

export function useCurrentDateTime(): CurrentDateTime {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const updateTime = () => setNow(new Date());
    updateTime();
    const timer = window.setInterval(updateTime, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return {
    now,
    date: now
      ? now.toLocaleDateString("th-TH", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "",
    time: now
      ? now.toLocaleTimeString("th-TH", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      : "",
  };
}

export const THAI_PROVINCES = Object.freeze([
  "กรุงเทพมหานคร",
  "กระบี่",
  "กาญจนบุรี",
  "กาฬสินธุ์",
  "กำแพงเพชร",
  "ขอนแก่น",
  "จันทบุรี",
  "ฉะเชิงเทรา",
  "ชลบุรี",
  "ชัยนาท",
  "ชัยภูมิ",
  "ชุมพร",
  "เชียงราย",
  "เชียงใหม่",
  "ตรัง",
  "ตราด",
  "ตาก",
  "นครนายก",
  "นครปฐม",
  "นครพนม",
  "นครราชสีมา",
  "นครศรีธรรมราช",
  "นครสวรรค์",
  "นนทบุรี",
  "นราธิวาส",
  "น่าน",
  "บึงกาฬ",
  "บุรีรัมย์",
  "ปทุมธานี",
  "ประจวบคีรีขันธ์",
  "ปราจีนบุรี",
  "ปัตตานี",
  "พระนครศรีอยุธยา",
  "พะเยา",
  "พังงา",
  "พัทลุง",
  "พิจิตร",
  "พิษณุโลก",
  "เพชรบุรี",
  "เพชรบูรณ์",
  "แพร่",
  "ภูเก็ต",
  "มหาสารคาม",
  "มุกดาหาร",
  "แม่ฮ่องสอน",
  "ยโสธร",
  "ยะลา",
  "ร้อยเอ็ด",
  "ระนอง",
  "ระยอง",
  "ราชบุรี",
  "ลพบุรี",
  "ลำปาง",
  "ลำพูน",
  "เลย",
  "ศรีสะเกษ",
  "สกลนคร",
  "สงขลา",
  "สตูล",
  "สมุทรปราการ",
  "สมุทรสงคราม",
  "สมุทรสาคร",
  "สระแก้ว",
  "สระบุรี",
  "สิงห์บุรี",
  "สุโขทัย",
  "สุพรรณบุรี",
  "สุราษฎร์ธานี",
  "สุรินทร์",
  "หนองคาย",
  "หนองบัวลำภู",
  "อ่างทอง",
  "อำนาจเจริญ",
  "อุดรธานี",
  "อุตรดิตถ์",
  "อุทัยธานี",
  "อุบลราชธานี",
]);

export function formatMoney(value: number, decimals: number | "auto" = 0): string {
  const minimumFractionDigits =
    decimals === "auto"
      ? Number.isInteger(value)
        ? 0
        : 2
      : decimals;
  const maximumFractionDigits = decimals === "auto" ? 2 : decimals;

  return new Intl.NumberFormat("th-TH", {
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(value);
}

const PAYMENT_STEPS = ["ค้นหา", "ตรวจสอบ", "ชำระ"] as const;

export function PayPaymentStepper({
  current,
  showCompletedChecks = true,
}: {
  current: 1 | 2 | 3;
  showCompletedChecks?: boolean;
}) {
  return (
    <nav aria-label="ขั้นตอนการชำระค่าจอดรถ" className="px-5 pt-3.5">
      <ol className="flex items-center">
        {PAYMENT_STEPS.map((step, index) => {
          const number = index + 1;
          const done = number < current;
          const active = number === current;
          return (
            <li
              key={step}
              className={cn(
                "flex min-w-0 items-center gap-2",
                index < PAYMENT_STEPS.length - 1 && "flex-1",
              )}
            >
              <span
                aria-current={active ? "step" : undefined}
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full text-label font-bold",
                  done || active
                    ? "bg-primary text-on-primary"
                    : "bg-surface text-fg-3",
                )}
              >
                {done && showCompletedChecks ? (
                  <Check size={14} aria-hidden />
                ) : (
                  number
                )}
              </span>
              <span
                className={cn(
                  "shrink-0 text-lead",
                  active ? "font-semibold text-fg" : "text-fg-3",
                )}
              >
                {step}
              </span>
              {index < PAYMENT_STEPS.length - 1 && (
                <span
                  className={cn(
                    "mx-1 h-0.5 min-w-2 flex-1 rounded-xs",
                    done ? "bg-primary" : "bg-line",
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function PayCountdown({ onExpire }: { onExpire: () => void }) {
  const [remaining, setRemaining] = useState(600);
  const remainingRef = useRef(600);
  const expireRef = useRef(onExpire);

  useEffect(() => {
    expireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (remainingRef.current <= 1) {
        remainingRef.current = 0;
        setRemaining(0);
        window.clearInterval(timer);
        return;
      }
      remainingRef.current -= 1;
      setRemaining(remainingRef.current);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (remaining === 0) expireRef.current();
  }, [remaining]);

  return (
    <span className="tabular-nums">
      {String(Math.floor(remaining / 60)).padStart(2, "0")}:
      {String(remaining % 60).padStart(2, "0")}
    </span>
  );
}

function VehiclePlate({ session }: { session: Session }) {
  return (
    <div className="mx-auto w-fit rounded-xl border-2 border-fg px-5 py-2 text-center">
      <p className="text-kpi font-bold text-fg">{session.plate}</p>
      <p className="text-lead text-fg-2">{session.province}</p>
    </div>
  );
}

export function DetailRow({
  label,
  value,
  tabular = false,
}: {
  label: string;
  value: string;
  tabular?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-lead text-fg-2">{label}</dt>
      <dd
        className={cn(
          "text-right text-lead font-semibold text-fg",
          tabular && "tabular-nums",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

export function ParkingDetails({
  session,
  entryTimeLabel,
  durationLabel,
}: {
  session: Session;
  entryTimeLabel: string;
  durationLabel: string;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4.5">
      <VehiclePlate session={session} />
      <div className="h-px bg-line" />
      <dl className="flex flex-col gap-3.5">
        <DetailRow label="ทะเบียน" value={session.plate} />
        <DetailRow
          label="ประเภทรถ"
          value={session.vehicleType ?? "ไม่ระบุ"}
        />
        <DetailRow label="เวลาเข้า" value={entryTimeLabel} tabular />
        <DetailRow label="เวลาจอด" value={durationLabel} tabular />
      </dl>
    </section>
  );
}