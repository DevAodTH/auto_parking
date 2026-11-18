import Link from "next/link";
import "bootstrap-icons/font/bootstrap-icons.css";

import { buttonVariants } from "@/components/tailgrids/core/button";
import { cn } from "@/utils/cn";

/**
 * ส่วนประกอบเล็กที่ใช้ร่วมกันในหน้า Kiosk ทางออกจริง
 * ข้อความและ href ถูกส่งจาก waiting/saved views; callback ใช้ reset local form state เท่านั้น
 * การบันทึก session/payment/Audit อยู่ใน KioskGateView ไม่อยู่ใน panel เหล่านี้
 */
export type KioskStep = "waiting" | "edit" | "saved";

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
        <i className="bi bi-car-front text-kiosk-lg leading-none" aria-hidden="true" />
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
        <i className="bi bi-arrow-right text-h3 leading-none" aria-hidden="true" />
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
      <i className="bi bi-arrow-left text-h3 leading-none" aria-hidden="true" />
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
        <i className="bi bi-check-circle-fill text-h2 leading-none" aria-hidden="true" />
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
