"use client";

import { getFreshStoredSessions } from "@/db/sessions/sessions-store";
import type { Session } from "@/db/sessions/session-schema";
import { applyOccupancy } from "./occupancy";
import { getLatestParkingLayout } from "./parking-layout-store";

type Spot = NonNullable<Session["demoParking"]>;

/**
 * Picks one free slot at random for a car entering through the Kiosk Demo. A slot is free when the saved
 * layout says so and no parked car sits in it. Nothing is written: the car's own session is what makes
 * the slot occupied. With `typePreference` (slot type ids, best first) only the first type that still has
 * a free slot is used; without it any free slot may be taken. With `buildingId` only that building's slots are
 * used; when it has no slot of any wanted type (a building made in Settings has its own types) any of its free
 * slots will do.
 */
export function pickDemoParkingSlot(typePreference?: readonly string[], buildingId?: string): Spot {
  const layout = applyOccupancy(getLatestParkingLayout(), getFreshStoredSessions());
  const buildings = buildingId === undefined ? layout : layout.filter((building) => building.id === buildingId);
  const free = buildings.flatMap((building) => building.floors.flatMap((floor) =>
    floor.slots.filter((slot) => slot.status === "free")
      .map((slot) => ({ buildingId: building.id, floorId: floor.id, slotId: slot.id, type: slot.type })),
  ));
  const hasWantedType = buildings.some((building) => building.floors.some((floor) => floor.slots.some((slot) => typePreference?.includes(slot.type))));
  const available = typePreference && (buildingId === undefined || hasWantedType)
    ? typePreference.map((type) => free.filter((slot) => slot.type === type)).find((group) => group.length > 0) ?? []
    : free;
  if (!available.length) throw new Error(typePreference ? "ไม่มีช่องจอดว่างที่เหมาะกับรถประเภทนี้ กรุณาเลือกประเภทรถอื่นหรือเพิ่มช่องว่างใน Parking Layout" : "ไม่มีช่องจอดว่าง กรุณาเพิ่มช่องว่างใน Parking Layout ก่อน");
  const random = crypto.getRandomValues(new Uint32Array(1))[0] / 0x100000000;
  const { type: _type, ...spot } = available[Math.floor(random * available.length)];
  void _type;
  return spot;
}
