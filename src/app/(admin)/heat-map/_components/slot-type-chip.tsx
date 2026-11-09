import { Accessibility, Bike, Car, Crown, SquareParking, Truck, Zap, type LucideIcon } from "lucide-react";

import { getSlotTypes } from "@/db/slot-types/slot-types";
import { useSlotTypes } from "@/db/slot-types/slot-types-store";
import type { SlotType } from "@/db/slot-types/slot-types";
import { cn } from "@/utils/cn";

// Class names are written out in full so Tailwind can see them (a template string would be purged).
const ICONS: Record<string, LucideIcon> = {
  car: Car,
  zap: Zap,
  accessibility: Accessibility,
  crown: Crown,
  truck: Truck,
  bike: Bike,
  parking: SquareParking,
};

const COLORS: Record<string, string> = {
  "type-general": "text-type-general",
  "type-ev": "text-type-ev",
  "type-accessible": "text-type-accessible",
  "type-vip": "text-type-vip",
  warning: "text-warning",
  success: "text-success",
  danger: "text-danger",
  primary: "text-primary",
};

export function slotTypeOf(id: string, slotTypes: readonly SlotType[] = getSlotTypes()) {
  return slotTypes.find((t) => t.id === id);
}

/** The type icon in the type colour (colour belongs to icons only); null when the type no longer exists. */
export function SlotTypeIcon({ typeId, size = 14, className }: { typeId: string; size?: number; className?: string }) {
  const slotTypes = useSlotTypes();
  const type = slotTypeOf(typeId, slotTypes);
  if (!type) return null;
  const Icon = ICONS[type.icon] ?? Car;
  return <Icon size={size} aria-hidden className={cn(COLORS[type.color] ?? "text-fg-2", className)} />;
}

/** Type chip: the type icon (in the type colour, icons only) + the type name. */
export function SlotTypeChip({ typeId, className }: { typeId: string; className?: string }) {
  const slotTypes = useSlotTypes();
  const type = slotTypeOf(typeId, slotTypes);
  if (!type) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.75 text-label text-fg-2",
        className,
      )}
    >
      <SlotTypeIcon typeId={typeId} className="shrink-0" />
      {type.name}
    </span>
  );
}
