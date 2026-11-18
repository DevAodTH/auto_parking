import Link from "next/link";
import { ArrowLeft, ArrowRight, CarFront, CheckCircle2 } from "lucide-react";

import { buttonVariants } from "@/components/tailgrids/core/button";
import { cn } from "@/utils/cn";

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
        <CarFront size={30} aria-hidden />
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
        <ArrowRight size={20} aria-hidden />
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
      <ArrowLeft size={20} aria-hidden />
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
        <CheckCircle2 size={32} aria-hidden />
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
