"use client";

import { getLatestParkingLayout, persistParkingLayout } from "./parking-layout-store";
import type { Session } from "@/db/sessions/session-schema";
import { newSessionId } from "@/utils/id";

type Claim = NonNullable<Session["demoParking"]>;

/**
 * Occupies one free slot at random. With `typePreference` (slot type ids, best first) only the first type that
 * still has a free slot is used; without it any free slot may be taken.
 */
export function claimDemoParkingSlot(typePreference?: readonly string[]): Claim {
  const layout = getLatestParkingLayout();
  const free = layout.flatMap((building) => building.floors.flatMap((floor) =>
    floor.slots.filter((slot) => slot.status === "free" && !slot.demoClaimId)
      .map((slot) => ({ buildingId: building.id, floorId: floor.id, slotId: slot.id, type: slot.type })),
  ));
  const available = typePreference
    ? typePreference.map((type) => free.filter((slot) => slot.type === type)).find((group) => group.length > 0) ?? []
    : free;
  if (!available.length) throw new Error(typePreference ? "ไม่มีช่องจอดว่างที่เหมาะกับรถประเภทนี้ กรุณาเลือกประเภทรถอื่นหรือเพิ่มช่องว่างใน Parking Layout" : "ไม่มีช่องจอดว่าง กรุณาเพิ่มช่องว่างใน Parking Layout ก่อน");
  const random = crypto.getRandomValues(new Uint32Array(1))[0] / 0x100000000;
  const { type: _type, ...spot } = available[Math.floor(random * available.length)];
  void _type;
  const claim = { ...spot, claimId: newSessionId() };
  const next = layout.map((building) => ({ ...building, floors: building.floors.map((floor) => ({
    ...floor,
    slots: floor.slots.map((slot) => building.id === claim.buildingId && floor.id === claim.floorId && slot.id === claim.slotId
      ? { ...slot, status: "occupied" as const, demoClaimId: claim.claimId } : slot),
  })) }));
  const result = persistParkingLayout(next, layout);
  if (!result.ok) throw new Error(result.error);
  return claim;
}

export function releaseDemoParkingSlot(claim: Claim): void {
  const layout = getLatestParkingLayout();
  let changed = false;
  const next = layout.map((building) => ({ ...building, floors: building.floors.map((floor) => ({
    ...floor,
    slots: floor.slots.map((slot) => {
      // token ยังชี้ช่องเดิมแม้ผู้ดูแลเปลี่ยนเลขช่องระหว่างรถจอดอยู่
      if (building.id !== claim.buildingId || floor.id !== claim.floorId || slot.demoClaimId !== claim.claimId) return slot;
      changed = true;
      const { demoClaimId: _claim, ...rest } = slot;
      void _claim;
      // ผู้ดูแลอาจปิดช่องภายหลัง: เก็บสถานะนั้นไว้ ไม่เปิดช่องแทนผู้ดูแล
      return { ...rest, status: slot.status === "occupied" ? "free" as const : slot.status };
    }),
  })) }));
  if (changed) {
    const result = persistParkingLayout(next, layout);
    if (!result.ok) throw new Error(result.error);
  }
}
