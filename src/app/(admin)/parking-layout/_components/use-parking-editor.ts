"use client";

import { useMemo, useRef, useState } from "react";

import type { Building } from "@/db/floors/floors";
import { getParkingLayout, resolveParkingLayout, restoreDefaultParkingLayout, saveParkingLayout, useParkingLayout } from "@/db/floors/parking-layout-store";
import { getStoredSlotTypes, useSlotTypes } from "@/db/slot-types/slot-types-store";
import { getParkingLotTypes, useParkingLotTypes } from "@/db/parking-lot-types/parking-lot-types-store";
import { projectLayout, slotTypeBuildingViolation, SLOT_TYPE_BUILDING_ERROR } from "@/db/floors/layout-settings";

import { cloneBuildings } from "./parking-editor-model";

type Layout = readonly Building[];
type History = { frames: readonly Layout[]; cursor: number; baseline: string; developer: boolean };
type Options = {
  onPersist: (before: Layout, after: Layout, detail: string) => void;
  onError: (message: string) => void;
  validate?: (before: Layout, after: Layout) => boolean;
};
const emptyHistory = (): History => ({ frames: [], cursor: -1, baseline: "", developer: false });
const equal = (a: Layout, b: Layout) => a === b || JSON.stringify(a) === JSON.stringify(b);
const SAVE_ERROR = "ไม่สามารถบันทึกผังลง Browser Storage ได้ กรุณาตรวจสอบพื้นที่หรือสิทธิ์การจัดเก็บข้อมูล";

/** Normal mode owns a draft; developer mode renders the durable store and persists each transaction. */
export function useParkingEditor({ onPersist, onError, validate }: Options) {
  const saved = useParkingLayout();
  const types = useSlotTypes();
  const lots = useParkingLotTypes();
  const [history, setHistory] = useState<History>(emptyHistory);
  const latest = useRef(history);
  // Update the ref synchronously in handlers, never inside a React state updater that may replay.
  const replace = (next: History) => { latest.current = next; setHistory(next); };
  const current = (): Layout => {
    const state = latest.current;
    return state.developer ? getParkingLayout() : resolveParkingLayout(state.frames[state.cursor] ?? getParkingLayout());
  };
  const draft = history.developer ? saved : history.frames[history.cursor] ?? saved;
  const buildings = useMemo(() => projectLayout(draft, types, lots), [draft, types, lots]);
  const changed = !history.developer && history.cursor >= 0 && JSON.stringify(draft) !== history.baseline;
  const validBuildingTypes = (layout: Layout) => {
    if (!slotTypeBuildingViolation(layout, getStoredSlotTypes(), getParkingLotTypes())) return true;
    onError(SLOT_TYPE_BUILDING_ERROR);
    return false;
  };

  const begin = () => {
    if (latest.current.developer) return;
    const data = getParkingLayout();
    replace({ frames: [cloneBuildings(data)], cursor: 0, baseline: JSON.stringify(data), developer: false });
  };
  const apply = (transform: (source: Layout) => Layout, detail = "แก้ไขผังที่จอด"): boolean => {
    const before = current();
    const after = transform(before);
    if (equal(before, after)) return false;
    if (!validBuildingTypes(after)) return false;
    if (validate && !validate(before, after)) return false;
    const state = latest.current;
    if (state.developer && !saveParkingLayout(after)) { onError(SAVE_ERROR); return false; }
    // A storage event from another tab invalidates the old undo branch rather than overwriting it.
    const aligned = state.cursor >= 0 && equal(resolveParkingLayout(state.frames[state.cursor]), before);
    const frames = aligned ? state.frames.slice(0, state.cursor + 1) : [cloneBuildings(before)];
    replace({ ...state, frames: [...frames, after], cursor: frames.length, baseline: state.baseline || JSON.stringify(before) });
    if (state.developer) onPersist(before, after, detail);
    return true;
  };
  const travel = (direction: -1 | 1): boolean => {
    const state = latest.current;
    const cursor = state.cursor + direction;
    if (cursor < 0 || cursor >= state.frames.length) return false;
    const before = current();
    if (state.developer && !equal(before, resolveParkingLayout(state.frames[state.cursor]))) {
      replace({ ...state, frames: [cloneBuildings(before)], cursor: 0 });
      onError("ผังถูกเปลี่ยนจากแท็บอื่น ประวัติย้อนกลับถูกล้างแล้ว กรุณาลองใหม่");
      return false;
    }
    const after = resolveParkingLayout(state.frames[cursor]);
    if (!validBuildingTypes(after)) return false;
    if (validate && !validate(before, after)) return false;
    if (state.developer && !saveParkingLayout(after)) { onError(SAVE_ERROR); return false; }
    replace({ ...state, cursor });
    if (state.developer) onPersist(before, after, direction === -1 ? "Developer: ย้อนกลับ" : "Developer: ทำซ้ำ");
    return true;
  };
  const save = (): boolean => {
    const before = getParkingLayout();
    const after = current();
    if (!validBuildingTypes(after)) return false;
    if (validate && !validate(before, after)) return false;
    if (!saveParkingLayout(after)) { onError(SAVE_ERROR); return false; }
    replace({ ...latest.current, frames: [cloneBuildings(after)], cursor: 0, baseline: JSON.stringify(after) });
    onPersist(before, after, "บันทึกผังที่จอด");
    return true;
  };
  const enableDeveloper = () => {
    const data = getParkingLayout();
    replace({ frames: [cloneBuildings(data)], cursor: 0, baseline: JSON.stringify(data), developer: true });
  };
  const exitDeveloper = () => {
    const data = getParkingLayout();
    replace({ frames: [cloneBuildings(data)], cursor: 0, baseline: JSON.stringify(data), developer: false });
  };
  const restore = (): boolean => {
    if (!latest.current.developer) return false;
    const before = getParkingLayout();
    if (!restoreDefaultParkingLayout()) { onError(SAVE_ERROR); return false; }
    const after = getParkingLayout();
    replace({ frames: [cloneBuildings(after)], cursor: 0, baseline: JSON.stringify(after), developer: true });
    onPersist(before, after, "Developer: Restore Default Parking Layout");
    return true;
  };

  return {
    buildings, changed, developer: history.developer, cursor: history.cursor,
    canUndo: history.cursor > 0, canRedo: history.cursor >= 0 && history.cursor < history.frames.length - 1,
    begin, apply, save, enableDeveloper, exitDeveloper, restore, current,
    undo: () => travel(-1), redo: () => travel(1),
    discard: () => replace(emptyHistory()),
    resetDraft: begin,
  };
}
