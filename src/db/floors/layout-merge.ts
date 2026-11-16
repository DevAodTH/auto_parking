import type { Building } from "./floors";

type Entity = Record<string, unknown> & { id: string };
export type LayoutConflict = { path: string; reason: "field" | "add" | "delete" | "rename" };
export const layoutsEqual = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);
const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * IDs are scoped by building/floor/collection. A rename is deliberately delete + add:
 * concurrent edits to the removed identity conflict rather than guessing which slot is which.
 * This is a synchronous localStorage merge, not a database transaction.
 */
export function mergeParkingLayouts(base: readonly Building[], local: readonly Building[], remote: readonly Building[]):
  { layout: readonly Building[]; conflicts: [] } | { layout: null; conflicts: LayoutConflict[] } {
  const conflicts: LayoutConflict[] = [];
  const conflict = (path: string, reason: LayoutConflict["reason"]) => { conflicts.push({ path, reason }); };
  const mergeValue = (before: unknown, ours: unknown, theirs: unknown, path: string, collection = false): unknown => {
    if (layoutsEqual(ours, before)) return theirs;
    if (layoutsEqual(theirs, before) || layoutsEqual(ours, theirs)) return ours;
    if (before === undefined) { conflict(path, "add"); return theirs; }
    if (ours === undefined || theirs === undefined) { conflict(path, "delete"); return theirs; }
    if (collection && Array.isArray(before) && Array.isArray(ours) && Array.isArray(theirs)) {
      return mergeEntities(before, ours, theirs, path);
    }
    if (record(before) && record(ours) && record(theirs)) {
      const result: Record<string, unknown> = {};
      for (const key of new Set([...Object.keys(before), ...Object.keys(ours), ...Object.keys(theirs)])) {
        const value = mergeValue(before[key], ours[key], theirs[key], `${path} / ${key}`, ["floors", "slots", "objects"].includes(key));
        if (value !== undefined) result[key] = value;
      }
      return result;
    }
    conflict(path, "field");
    return theirs;
  };
  const mergeEntities = (before: readonly Entity[], ours: readonly Entity[], theirs: readonly Entity[], path: string): Entity[] => {
    const byId = (items: readonly Entity[]) => new Map(items.map((item) => [item.id, item]));
    const b = byId(before), l = byId(ours), r = byId(theirs);
    if (path.endsWith(" / slots")) {
      for (const item of before) {
        if (l.has(item.id) || r.has(item.id)) continue;
        // Two different renames of one slot must not create two apparently unrelated additions.
        const samePosition = (candidate: Entity) => ["x", "y", "width", "length", "rotation"].every((key) => candidate[key] === item[key]);
        const localNames = ours.filter((candidate) => !b.has(candidate.id) && samePosition(candidate));
        const remoteNames = theirs.filter((candidate) => !b.has(candidate.id) && samePosition(candidate));
        if (localNames.length && remoteNames.length && !layoutsEqual(localNames.map((slot) => slot.id).sort(), remoteNames.map((slot) => slot.id).sort())) conflict(`${path} / ${item.id}`, "rename");
      }
    }
    const result: Entity[] = [];
    // Remote order is stable; append local additions. Floor display order uses its explicit order field.
    for (const id of new Set([...theirs.map((item) => item.id), ...ours.map((item) => item.id), ...before.map((item) => item.id)])) {
      const value = mergeValue(b.get(id), l.get(id), r.get(id), `${path} / ${id}`);
      if (value !== undefined) result.push(value as Entity);
    }
    return result;
  };
  const layout = mergeValue(base, local, remote, "ผัง", true) as readonly Building[];
  return conflicts.length ? { layout: null, conflicts } : { layout, conflicts: [] };
}

export function conflictMessage(conflicts: readonly LayoutConflict[], base: readonly Building[] = []): string {
  const labels: Record<string, string> = { floors: "ชั้น", slots: "ช่องจอด", objects: "วัตถุ", x: "ตำแหน่ง X", y: "ตำแหน่ง Y", status: "สถานะ", note: "หมายเหตุ", type: "ประเภท", width: "ความกว้าง", length: "ความยาว", rotation: "มุมหมุน", name: "ชื่อ", order: "ลำดับ" };
  const describe = (path: string) => {
    const parts = path.split(" / ");
    const building = base.find((item) => item.id === parts[1]);
    return parts.slice(1).map((part, index) => index === 0 ? building?.name ?? part : labels[part] ?? building?.floors.find((floor) => floor.id === part)?.name ?? part).join(" / ");
  };
  return `บันทึกไม่ได้: ข้อมูลถูกแก้ไขจากอีกแท็บและขัดแย้งกัน (${conflicts.slice(0, 3).map((item) => describe(item.path)).join("; ")}) ข้อมูลที่แก้ไขยังอยู่ กรุณาตรวจสอบ หรือใช้ “ย้อนกลับทั้งหมด” เพื่อเริ่มจากข้อมูลล่าสุด`;
}
