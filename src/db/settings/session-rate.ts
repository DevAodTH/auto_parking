/**
 * The hourly price of a car is the price Settings gives the building it parked in; a building without a price
 * of its own, or a car whose building cannot be found, uses the base price. Every place that charges a car
 * (the Kiosk Demo, /pay and the Kiosk exit) goes through here, so one car costs the same everywhere.
 */
import { buildingIdOfSession } from "@/db/floors/occupancy";
import type { Building } from "@/db/floors/floors";
import type { Session } from "@/db/sessions/session-schema";
import { getPricePerHourForParkingLotType, type Settings } from "./settings";

/** The building of a car; a car with no floor (a Customer demo car) belongs to the first building. */
function buildingOfSession(session: Session, layout: readonly Building[]): Building | undefined {
  if (session.demoParking) return layout.find((building) => building.id === session.demoParking?.buildingId);
  const id = buildingIdOfSession(layout, session);
  return id === undefined ? layout[0] : layout.find((building) => building.id === id);
}

/** The name of the building a car is in, for lists; "—" when the layout has no building. */
export function buildingNameOfSession(session: Session, layout: readonly Building[]): string {
  return buildingOfSession(session, layout)?.name ?? "—";
}

export function rateForSession(session: Session, settings: Settings, layout: readonly Building[]): number {
  const building = buildingOfSession(session, layout);
  return getPricePerHourForParkingLotType(settings, building ? (building.parkingLotTypeId ?? building.id) : null);
}

/** `settings` with `pricePerHour` set to the car's building price, to hand to the fee functions that take Settings. */
export function settingsForSession<T extends Settings>(settings: T, session: Session, layout: readonly Building[]): T {
  const pricePerHour = rateForSession(session, settings, layout);
  return pricePerHour === settings.pricePerHour ? settings : { ...settings, pricePerHour };
}
