import type { Floor, Slot } from "@/db/floors/floors";
import type { SlotType } from "@/db/slot-types/slot-types";
import { GRID_SIZE_METRES } from "./parking-grid";
import { nextSlotId } from "./parking-editor-model";
import { findCopyPlacement, newSlotCollision, rectangleBounds } from "@/db/floors/layout-collision";

export type Box = { x: number; y: number; width: number; length: number };
export function itemBounds(item: Box & { rotation?: number }): Box {
  return rectangleBounds(item);
}
export function slotsInBox(floor: Floor, box: Box): string[] {
  return floor.slots.filter((slot) => {
    const bounds = itemBounds(slot);
    return bounds.x < box.x + box.width && bounds.x + bounds.width > box.x && bounds.y < box.y + box.length && bounds.y + bounds.length > box.y;
  }).map((slot) => slot.id);
}
export function itemsInBox(floor: Floor, box: Box): string[] {
  return [...floor.slots, ...floor.objects].filter((item) => {
    const bounds = itemBounds(item);
    return bounds.x < box.x + box.width && bounds.x + bounds.width > box.x && bounds.y < box.y + box.length && bounds.y + bounds.length > box.y;
  }).map((item) => item.id);
}
/** One shared delta keeps the arrangement intact, including at floor edges. */
export function previewSelectionMove(floor: Floor, ids: readonly string[], dx: number, dy: number, snap = true): Floor {
  const selected = [...floor.slots, ...floor.objects].filter((item) => ids.includes(item.id));
  if (!selected.length || !Number.isFinite(dx) || !Number.isFinite(dy)) return floor;
  let minX = -Infinity, minY = -Infinity, maxX = Infinity, maxY = Infinity;
  for (const item of selected) {
    const bounds = itemBounds(item);
    minX = Math.max(minX, -Math.min(item.x, bounds.x));
    minY = Math.max(minY, -Math.min(item.y, bounds.y));
    maxX = Math.min(maxX, floor.width - Math.max(item.x + item.width, bounds.x + bounds.width));
    maxY = Math.min(maxY, floor.length - Math.max(item.y + item.length, bounds.y + bounds.length));
  }
  const delta = (value: number, min: number, max: number) => {
    if (!snap) return Math.min(max, Math.max(min, value));
    const first = Math.ceil((min - 1e-8) / GRID_SIZE_METRES), last = Math.floor((max + 1e-8) / GRID_SIZE_METRES);
    return first > last ? NaN : Math.min(last, Math.max(first, Math.round(value / GRID_SIZE_METRES))) * GRID_SIZE_METRES;
  };
  dx = delta(dx, minX, maxX); dy = delta(dy, minY, maxY);
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || (!dx && !dy) || minX > maxX || minY > maxY) return floor;
  const move = <T extends Box & { id: string }>(item: T): T => ids.includes(item.id) ? { ...item, x: Math.round((item.x + dx) * 1e6) / 1e6, y: Math.round((item.y + dy) * 1e6) / 1e6 } : item;
  return { ...floor, slots: floor.slots.map(move), objects: floor.objects.map(move) };
}
/** Reject the whole transaction, including selected objects, if any slot collides. */
export function moveSelection(floor: Floor, ids: readonly string[], dx: number, dy: number, snap = true): Floor {
  const next = previewSelectionMove(floor, ids, dx, dy, snap);
  return newSlotCollision(floor, next) ? floor : next;
}
export function deleteSelection(floor: Floor, ids: readonly string[]): Floor {
  if (![...floor.slots, ...floor.objects].some((item) => ids.includes(item.id))) return floor;
  return { ...floor, slots: floor.slots.filter((slot) => !ids.includes(slot.id)), objects: floor.objects.filter((object) => !ids.includes(object.id)) };
}
export function pasteSelection(floor: Floor, slots: readonly Slot[], types: readonly SlotType[], snap = true): { floor: Floor; ids: string[] } {
  let next = floor;
  const ids: string[] = [];
  for (const source of slots) {
    const type = types.find((item) => item.id === source.type);
    if (!type) return { floor, ids: [] };
    const id = nextSlotId(next, source.id.replace(/-\d+$/, ""));
    const copy: Slot = { ...source, id, width: type.width, length: type.length, status: "unknown", note: undefined, demoClaimId: undefined };
    next = { ...next, slots: [...next.slots, copy] }; ids.push(id);
  }
  const copies = findCopyPlacement(floor, next.slots.slice(floor.slots.length), snap);
  return copies ? { floor: { ...floor, slots: [...floor.slots, ...copies] }, ids } : { floor, ids: [] };
}
