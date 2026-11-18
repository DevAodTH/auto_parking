import { SLOT_STATUSES, type Building, type Floor, type Slot } from "@/db/floors/floors";
import type { SlotType } from "@/db/slot-types/slot-types";

import { positionOnFloor } from "./parking-grid";
import { MAX_SLOT_ID_LENGTH } from "@/db/floors/layout-settings";
import { findCopyPlacement, newSlotCollision } from "@/db/floors/layout-collision";

/** A fresh draft, including nested slots and objects; never mutate frozen seed. */
export function cloneBuildings(buildings: readonly Building[]): Building[] {
  return buildings.map((building) => ({
    ...building,
    floors: building.floors.map((floor) => ({
      ...floor,
      slots: floor.slots.map((slot) => ({ ...slot })),
      objects: floor.objects.map((object) => ({ ...object })),
    })),
  }));
}

export function replaceFloor(
  buildings: readonly Building[],
  buildingId: string,
  floor: Floor,
): Building[] {
  return buildings.map((building) =>
    building.id === buildingId
      ? { ...building, floors: building.floors.map((item) => item.id === floor.id ? floor : item) }
      : building,
  );
}

/** Delete one complete floor atomically; a building must retain one usable floor. */
export function removeFloor(buildings: readonly Building[], buildingId: string, floorId: string): readonly Building[] {
  const building = buildings.find((item) => item.id === buildingId);
  if (!building || building.floors.length <= 1 || !building.floors.some((floor) => floor.id === floorId)) return buildings;
  return buildings.map((item) => item.id === buildingId ? { ...item, floors: item.floors.filter((floor) => floor.id !== floorId) } : item);
}

/** Display labels are sequential; these are parking-slot labels, not session IDs. */
export function nextSlotId(floor: Floor, prefix = "E"): string {
  const label = prefix.trim().replace(/-\d+$/, "").toUpperCase().slice(0, MAX_SLOT_ID_LENGTH - 4) || "E";
  const used = new Set(floor.slots.map((slot) => slot.id.toUpperCase()));
  let next = 1;
  for (const id of used) {
    if (!id.startsWith(`${label}-`)) continue;
    const suffix = id.slice(label.length + 1);
    const number = Number(suffix);
    if (/^\d+$/.test(suffix) && Number.isSafeInteger(number) && number < Number.MAX_SAFE_INTEGER - 1) {
      next = Math.max(next, number + 1);
    }
  }
  if (String(next).length > MAX_SLOT_ID_LENGTH - 2) next = 1;
  const format = (number: number) => {
    const suffix = String(number).padStart(2, "0");
    return `${label.slice(0, MAX_SLOT_ID_LENGTH - suffix.length - 1)}-${suffix}`;
  };
  let candidate = format(next);
  while (used.has(candidate)) candidate = format(++next);
  return candidate;
}

const finite = (value: number) => Number.isFinite(value);

export function moveSlot(floor: Floor, id: string, x: number, y: number, snap = true): Floor {
  const slot = floor.slots.find((item) => item.id === id);
  if (!slot) return floor;
  const position = positionOnFloor(floor, slot, x, y, snap);
  return position ? updateSlot(floor, id, position) : floor;
}

/** Invalid or duplicate values leave the previous valid draft untouched. */
export function updateSlot(floor: Floor, id: string, patch: Partial<Slot>, snap = false): Floor {
  const original = floor.slots.find((slot) => slot.id === id);
  if (!original) return floor;
  const next = { ...original, ...patch };
  if (typeof next.id !== "string" || typeof next.type !== "string") return floor;
  next.id = next.id.trim().toUpperCase();
  next.type = next.type.trim();
  if (
    !next.id || !next.type ||
    (next.id !== original.id && next.id.length > MAX_SLOT_ID_LENGTH) ||
    floor.slots.some((slot) => slot.id !== id && slot.id.toUpperCase() === next.id) ||
    ![next.x, next.y, next.width, next.length, next.rotation].every(finite) ||
    next.width <= 0 || next.length <= 0 ||
    next.width > floor.width || next.length > floor.length ||
    !SLOT_STATUSES.includes(next.status) ||
    (next.note !== undefined && typeof next.note !== "string")
  ) return floor;

  next.rotation = ((next.rotation % 360) + 360) % 360;
  const geometryChanged = next.x !== original.x || next.y !== original.y || next.width !== original.width || next.length !== original.length || next.rotation !== original.rotation;
  if (geometryChanged) {
    const position = positionOnFloor(floor, next, next.x, next.y, snap);
    if (!position) return floor;
    Object.assign(next, position);
    if (newSlotCollision(floor, { slots: floor.slots.map((slot) => slot.id === id ? next : slot) })) return floor;
  }
  if (Object.keys(next).every((key) => next[key as keyof Slot] === original[key as keyof Slot])) return floor;
  return { ...floor, slots: floor.slots.map((slot) => slot.id === id ? next : slot) };
}

export function addSlot(floor: Floor, type: SlotType, x: number, y: number, prefix = "E", snap = true): Floor {
  if (
    !type.id.trim() ||
    ![x, y, type.width, type.length].every(finite) ||
    type.width <= 0 || type.length <= 0 ||
    type.width > floor.width || type.length > floor.length
  ) return floor;
  const position = positionOnFloor(floor, type, x, y, snap);
  if (!position) return floor;

  const slot: Slot = {
    id: nextSlotId(floor, prefix),
    type: type.id,
    ...position,
    width: type.width,
    length: type.length,
    rotation: 0,
    // A newly drawn slot has no sensor reading yet.
    status: "unknown",
  };
  const next = { ...floor, slots: [...floor.slots, slot] };
  return newSlotCollision(floor, next) ? floor : next;
}

export function deleteSlot(floor: Floor, id: string): Floor {
  if (!floor.slots.some((slot) => slot.id === id)) return floor;
  return { ...floor, slots: floor.slots.filter((slot) => slot.id !== id) };
}

export function duplicateSlot(floor: Floor, id: string, snap = true): Floor {
  const slot = floor.slots.find((item) => item.id === id);
  if (!slot) return floor;
  const position = positionOnFloor(floor, slot, slot.x, slot.y, snap);
  if (!position) return floor;
  const duplicate: Slot = {
    ...slot,
    id: nextSlotId(floor, slot.id.replace(/-\d+$/, "")),
    ...position,
    status: "unknown",
    note: undefined,
    demoClaimId: undefined,
  };
  const copies = findCopyPlacement(floor, [duplicate], snap);
  return copies ? { ...floor, slots: [...floor.slots, ...copies] } : floor;
}
