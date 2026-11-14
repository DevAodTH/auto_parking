import { getFloors, hasSlot } from "@/db/floors/floors";

export const VEHICLE_TYPES = [
  "Sedan",
  "SUV",
  "Pickup",
  "Hatchback",
  "Van / MPV",
  "รถไฟฟ้า",
] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];

export const GATES = ["ประตู 1", "ประตู 2", "ประตู 3", "ประตู 4"] as const;
export type Gate = (typeof GATES)[number];

export type Session = {
  id: string;
  plate: string;
  /** Written in full, e.g. "กรุงเทพมหานคร" */
  province: string;
  /** null = the camera did not classify the vehicle (Figma shows no type) */
  vehicleType: VehicleType | null;
  /** null until the parking floor is known */
  floor: string | null;
  /** null until the parking slot is known */
  slot: string | null;
  /** "YYYY-MM-DD HH:MM" */
  entryAt: string;
  /** Same format, or null while the car is still parked */
  exitAt: string | null;
  entryGate: Gate;
  /** null while the car is still parked */
  exitGate: Gate | null;
  entryImage: string | null;
  /** Total baht paid for the session, or null before the first payment */
  fee: number | null;
};

const rec = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const isText = (value: unknown): value is string =>
  typeof value === "string" && value !== "";
const isTime = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value);
const isGate = (value: unknown): value is Gate =>
  typeof value === "string" && GATES.includes(value as Gate);
const isFee = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value > 0 &&
  Math.abs(Math.round(value * 100) - value * 100) < 1e-9;

/** Says whether `slot` is a known slot on `floor`. Lets each caller choose which layout to trust. */
export type SlotKnown = (floor: string, slot: string) => boolean;

function isSession(value: unknown, slotKnown: SlotKnown): value is Session {
  return (
    rec(value) &&
    isText(value.id) &&
    isText(value.plate) &&
    isText(value.province) &&
    (value.vehicleType === null ||
      VEHICLE_TYPES.includes(value.vehicleType as VehicleType)) &&
    (value.floor === null || isText(value.floor)) &&
    (value.slot === null ||
      (isText(value.slot) &&
        isText(value.floor) &&
        slotKnown(value.floor, value.slot))) &&
    isTime(value.entryAt) &&
    (value.exitAt === null ||
      (isTime(value.exitAt) && value.exitAt >= value.entryAt)) &&
    isGate(value.entryGate) &&
    (value.exitAt === null
      ? value.exitGate === null
      : isGate(value.exitGate)) &&
    (value.entryImage === null || isText(value.entryImage)) &&
    (value.fee === null || isFee(value.fee))
  );
}

function hasValidVisitTimeline(sessions: readonly Session[]): boolean {
  const visits = new Map<string, Session[]>();
  for (const session of sessions) {
    const plate = session.plate.replace(/\s+/g, "").toLocaleUpperCase("th-TH");
    const province = session.province.trim().replace(/\s+/g, "");
    const key = `${plate}\0${province}`;
    const sameVehicle = visits.get(key) ?? [];
    sameVehicle.push(session);
    visits.set(key, sameVehicle);
  }

  for (const sameVehicle of visits.values()) {
    sameVehicle.sort((a, b) => a.entryAt.localeCompare(b.entryAt));
    for (let index = 1; index < sameVehicle.length; index += 1) {
      const previous = sameVehicle[index - 1];
      const current = sameVehicle[index];
      if (previous.exitAt === null || previous.exitAt > current.entryAt) return false;
    }
  }
  return true;
}

/** Builds a session-list check that asks `slotKnown` whether each non-null slot exists. */
export function createSessionListValidator(
  slotKnown: SlotKnown,
): (value: unknown) => value is readonly Session[] {
  return (value): value is readonly Session[] => {
    if (!Array.isArray(value) || !value.every((item) => isSession(item, slotKnown))) {
      return false;
    }
    const sessions = value as Session[];
    return (
      new Set(sessions.map((session) => session.id)).size === sessions.length &&
      hasValidVisitTimeline(sessions)
    );
  };
}

/** Seed behaviour: a slot must exist in the seed layout. Used by `loadSessions` and server code. */
export const isSessionList = createSessionListValidator((floor, slot) =>
  hasSlot(getFloors(), floor, slot),
);

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

/** Validates the seed and returns it deep-frozen. Throws naming the file when it is invalid. */
export function loadSessions(
  input: unknown,
  source = "sessions.json",
): readonly Session[] {
  if (!isSessionList(input)) throw new Error(`${source} is invalid`);
  return deepFreeze(structuredClone(input));
}
