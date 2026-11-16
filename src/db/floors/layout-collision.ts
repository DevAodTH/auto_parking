import type { Building, Floor, Slot } from "./floors";
import { GRID_SIZE_METRES, positionOnFloor } from "./layout-geometry";

export type Rectangle = { x: number; y: number; width: number; length: number; rotation?: number };
/** Metres: smaller than persisted six-decimal coordinates, large enough for trig rounding. */
export const COLLISION_EPSILON = 1e-7;
export const COLLISION_ERROR = "ช่องจอดซ้อนกับช่องจอดอื่น กรุณาเลือกตำแหน่งใหม่";
const radians = (item: Rectangle) => ((item.rotation ?? 0) % 360) * Math.PI / 180;
const axes = (item: Rectangle) => {
  const angle = radians(item), c = Math.cos(angle), s = Math.sin(angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
};

export function rectangleBounds(item: Rectangle): Rectangle {
  const angle = radians(item), c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
  const width = item.width * c + item.length * s, length = item.width * s + item.length * c;
  return { x: item.x + (item.width - width) / 2, y: item.y + (item.length - length) / 2, width, length };
}

/** SAT on the four edge normals. Touching edges/corners do not overlap. Rotation matches SVG. */
export function rectanglesOverlap(a: Rectangle, b: Rectangle): boolean {
  const aa = axes(a), bb = axes(b);
  const dx = b.x + b.width / 2 - a.x - a.width / 2;
  const dy = b.y + b.length / 2 - a.y - a.length / 2;
  const extent = (item: Rectangle, local: ReturnType<typeof axes>, axis: "x" | "y") => (item.width * Math.abs(local[0][axis]) + item.length * Math.abs(local[1][axis])) / 2;
  if (extent(a, aa, "x") + extent(b, bb, "x") - Math.abs(dx) <= COLLISION_EPSILON || extent(a, aa, "y") + extent(b, bb, "y") - Math.abs(dy) <= COLLISION_EPSILON) return false;
  for (const axis of [...aa, ...bb]) {
    const dot = (v: { x: number; y: number }) => Math.abs(v.x * axis.x + v.y * axis.y);
    const radius = (item: Rectangle, local: ReturnType<typeof axes>) => item.width / 2 * dot(local[0]) + item.length / 2 * dot(local[1]);
    if (radius(a, aa) + radius(b, bb) - Math.abs(dx * axis.x + dy * axis.y) <= COLLISION_EPSILON) return false;
  }
  return true;
}

export function insideFloor(floor: Pick<Floor, "width" | "length">, item: Rectangle): boolean {
  if (![item.x, item.y, item.width, item.length, item.rotation ?? 0].every(Number.isFinite) || item.width <= 0 || item.length <= 0) return false;
  const bounds = rectangleBounds(item);
  return [item, bounds].every((rect) => rect.x >= -COLLISION_EPSILON && rect.y >= -COLLISION_EPSILON && rect.x + rect.width <= floor.width + COLLISION_EPSILON && rect.y + rect.length <= floor.length + COLLISION_EPSILON);
}

export const sameGeometry = (a: Rectangle, b: Rectangle) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.length === b.length && (a.rotation ?? 0) === (b.rotation ?? 0);

/** Existing overlapping pairs are grandfathered; never turn a metadata/status edit into a failure. */
export function newSlotCollision(before: Pick<Floor, "slots">, after: Pick<Floor, "slots">): [string, string] | null {
  const previous = new Map(before.slots.map((slot) => [slot.id, slot]));
  for (let i = 0; i < after.slots.length; i++) for (let j = i + 1; j < after.slots.length; j++) {
    const a = after.slots[i], b = after.slots[j];
    const oldA = previous.get(a.id), oldB = previous.get(b.id);
    if (oldA && oldB) {
      const unchanged = sameGeometry(a, oldA) && sameGeometry(b, oldB);
      const translatedTogether = a.width === oldA.width && a.length === oldA.length && a.rotation === oldA.rotation && b.width === oldB.width && b.length === oldB.length && b.rotation === oldB.rotation && Math.abs(a.x - oldA.x - b.x + oldB.x) < 1e-9 && Math.abs(a.y - oldA.y - b.y + oldB.y) < 1e-9;
      if (unchanged || translatedTogether) continue;
    }
    if (!rectanglesOverlap(a, b)) continue;
    if (oldA && oldB && rectanglesOverlap(oldA, oldB)) continue;
    // A label rename must not invalidate an existing, geometrically unchanged pair.
    const originalA = oldA ?? before.slots.find((slot) => sameGeometry(slot, a));
    const originalB = oldB ?? before.slots.find((slot) => sameGeometry(slot, b));
    if (originalA && originalB && originalA !== originalB && rectanglesOverlap(originalA, originalB)) continue;
    return [a.id, b.id];
  }
  return null;
}

export function layoutGeometryError(before: readonly Building[], after: readonly Building[]): string | null {
  for (const building of after) for (const floor of building.floors) {
    const previous = before.find((item) => item.id === building.id)?.floors.find((item) => item.id === floor.id);
    for (const slot of floor.slots) {
      if (insideFloor(floor, slot)) continue;
      const original = previous?.slots.find((item) => item.id === slot.id);
      if (original && previous?.width === floor.width && previous.length === floor.length && sameGeometry(original, slot)) continue;
      return `ช่อง ${slot.id} อยู่นอกพื้นที่ชั้น ${floor.name}`;
    }
    const collision = newSlotCollision(previous ?? { slots: [] }, floor);
    if (collision) return `${COLLISION_ERROR} (${building.name} / ${floor.name}: ${collision.join(", ")})`;
  }
  return null;
}

/** Copies move as one rigid group. Search a free position rather than leaving an overlapping copy. */
export function findCopyPlacement(floor: Floor, copies: readonly Slot[], snap = true): readonly Slot[] | null {
  if (!copies.length || newSlotCollision({ slots: [] }, { slots: copies })) return null;
  if (snap) {
    const anchor = positionOnFloor(floor, copies[0], copies[0].x, copies[0].y, true);
    if (!anchor) return null;
    const dx = anchor.x - copies[0].x, dy = anchor.y - copies[0].y;
    copies = copies.map((slot) => ({ ...slot, x: slot.x + dx, y: slot.y + dy }));
  }
  const bounds = copies.map(rectangleBounds);
  const left = Math.min(...bounds.map((item, i) => Math.min(item.x, copies[i].x)));
  const top = Math.min(...bounds.map((item, i) => Math.min(item.y, copies[i].y)));
  const right = Math.max(...bounds.map((item, i) => Math.max(item.x + item.width, copies[i].x + copies[i].width)));
  const bottom = Math.max(...bounds.map((item, i) => Math.max(item.y + item.length, copies[i].y + copies[i].length)));
  const step = GRID_SIZE_METRES;
  const firstX = Math.ceil((-left - COLLISION_EPSILON) / step) * step;
  const lastX = Math.floor((floor.width - right + COLLISION_EPSILON) / step) * step;
  const firstY = Math.ceil((-top - COLLISION_EPSILON) / step) * step;
  const lastY = Math.floor((floor.length - bottom + COLLISION_EPSILON) / step) * step;
  const tryOffset = (dx: number, dy: number): readonly Slot[] | null => {
    const next = copies.map((slot) => ({ ...slot, x: Math.round((slot.x + dx) * 1e6) / 1e6, y: Math.round((slot.y + dy) * 1e6) / 1e6 }));
    return next.every((slot) => insideFloor(floor, slot) && floor.slots.every((other) => !rectanglesOverlap(slot, other))) ? next : null;
  };
  // Preserve the familiar offset if it is free; then try directly beside/below the group.
  for (const [dx, dy] of [[1, 1], [Math.ceil((right - left) / step) * step, 0], [0, Math.ceil((bottom - top) / step) * step]]) {
    const result = tryOffset(dx, dy);
    if (result) return result;
  }
  for (let y = firstY; y <= lastY + COLLISION_EPSILON; y += step) for (let x = firstX; x <= lastX + COLLISION_EPSILON; x += step) {
    const result = tryOffset(x, y);
    if (result) return result;
  }
  // In free mode a fractional floor edge may offer a fit that the half-metre lattice cannot.
  return snap ? null : tryOffset(-left, -top);
}
