/** One grid square is half a metre; a 2.5 × 5 m slot occupies 5 × 10 squares. */
export const GRID_SIZE_METRES = 0.5;
export const PIXELS_PER_METRE = 16;

const PRECISION = 1_000_000;
const EPSILON = 1e-9;
const round = (value: number) => Math.round(value * PRECISION) / PRECISION || 0;

export const gridCells = (metres: number): number => round(metres / GRID_SIZE_METRES);

type Size = { width: number; length: number };
type Item = Size & { rotation?: number };
type Point = { x: number; y: number };

function axisPosition(value: number, minimum: number, maximum: number, offset: number, snap: boolean): number | null {
  if (maximum < minimum - EPSILON) return null;
  if (snap) {
    // Restrict the lattice before clamping: an arbitrary floor edge is not a grid line.
    const first = Math.ceil((minimum + offset) / GRID_SIZE_METRES - EPSILON);
    const last = Math.floor((maximum + offset) / GRID_SIZE_METRES + EPSILON);
    if (first > last) return null;
    const nearest = Math.round((value + offset) / GRID_SIZE_METRES);
    return round(Math.min(Math.max(nearest, first), last) * GRID_SIZE_METRES - offset);
  }
  const first = Math.ceil(minimum * PRECISION - EPSILON) / PRECISION;
  const last = Math.floor(maximum * PRECISION + EPSILON) / PRECISION;
  if (first > last) return null;
  return Math.min(Math.max(round(value), first), last);
}

/**
 * Positions are metres from the unrotated top-left. SVG rotates around the centre.
 * At 0/90/180/270°, snap the visible top-left so rotated slots still follow the grid.
 * Oblique slots keep their original anchor on the grid; their sloping edges cannot
 * all coincide with a square grid. Dimensions are never rounded or resized.
 */
export function positionOnFloor(floor: Size, item: Item, x: number, y: number, snap = true): Point | null {
  const rotation = item.rotation ?? 0;
  if (
    ![floor.width, floor.length, item.width, item.length, rotation, x, y].every(Number.isFinite) ||
    floor.width <= 0 || floor.length <= 0 || item.width <= 0 || item.length <= 0
  ) return null;

  const angle = ((rotation % 360) + 360) % 360;
  const quarterTurn = Math.abs(angle / 90 - Math.round(angle / 90)) < EPSILON;
  const swapped = Math.round(angle / 90) % 2 !== 0;
  const radians = angle * Math.PI / 180;
  const visibleWidth = quarterTurn
    ? swapped ? item.length : item.width
    : Math.abs(item.width * Math.cos(radians)) + Math.abs(item.length * Math.sin(radians));
  const visibleLength = quarterTurn
    ? swapped ? item.width : item.length
    : Math.abs(item.width * Math.sin(radians)) + Math.abs(item.length * Math.cos(radians));
  const offsetX = (item.width - visibleWidth) / 2;
  const offsetY = (item.length - visibleLength) / 2;

  // Keep both the visual bounds and the persisted unrotated rectangle inside the floor.
  const nextX = axisPosition(x, Math.max(0, -offsetX), Math.min(floor.width - item.width, floor.width - visibleWidth - offsetX), quarterTurn ? offsetX : 0, snap);
  const nextY = axisPosition(y, Math.max(0, -offsetY), Math.min(floor.length - item.length, floor.length - visibleLength - offsetY), quarterTurn ? offsetY : 0, snap);
  return nextX === null || nextY === null ? null : { x: nextX, y: nextY };
}
