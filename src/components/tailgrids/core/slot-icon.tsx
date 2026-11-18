"use client";

import { Accessibility, Bike, CarFront, Crown, SquareParking, Truck, Zap, type LucideProps } from "lucide-react";
import { useCustomSlotIcons } from "@/db/slot-icons/slot-icons-store";
import { cn } from "@/utils/cn";

const BUILTIN = { car: CarFront, zap: Zap, accessibility: Accessibility, crown: Crown, truck: Truck, bike: Bike, parking: SquareParking };

/** ใช้ SVG เป็น image document แยก ไม่ execute script; mask รับสีจาก token/currentColor */
export function SlotIcon({ icon, svg, size = 18, className, x, y, ...props }: LucideProps & { icon: string; svg?: string }) {
  const icons = useCustomSlotIcons();
  const custom = icons.find((item) => item.id === icon);
  const Icon = BUILTIN[icon as keyof typeof BUILTIN] ?? SquareParking;
  const source = svg ?? custom?.svg;
  if (!source) return <Icon size={size} x={x} y={y} className={cn(className)} {...props} />;
  const url = `url("data:image/svg+xml,${encodeURIComponent(source)}")`;
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 24 24" className={cn("shrink-0", className)} {...props}>
      <foreignObject width="24" height="24">
        <span className="block size-6 bg-current" style={{ maskImage: url, WebkitMaskImage: url, maskSize: "contain", maskRepeat: "no-repeat", maskPosition: "center" }} />
      </foreignObject>
    </svg>
  );
}
