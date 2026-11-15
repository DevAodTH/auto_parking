const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Remove only retired road objects. All floors, slots, other objects and extra fields survive. */
export function removeLegacyRoads(value: unknown): unknown {
  if (!Array.isArray(value)) return value;
  let changed = false;
  const result = value.map((building: unknown) => {
    if (!record(building) || !Array.isArray(building.floors)) return building;
    let buildingChanged = false;
    const floors = building.floors.map((floor: unknown) => {
      if (!record(floor) || !Array.isArray(floor.objects)) return floor;
      const objects = floor.objects.filter((object: unknown) => !record(object) || object.kind !== "lane");
      if (objects.length === floor.objects.length) return floor;
      buildingChanged = true;
      return { ...floor, objects };
    });
    if (!buildingChanged) return building;
    changed = true;
    return { ...building, floors };
  });
  return changed ? result : value;
}
