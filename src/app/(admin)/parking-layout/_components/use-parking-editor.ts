"use client";

import { useMemo, useRef, useState } from "react";

import type { Building } from "@/db/floors/floors";
import { applyOccupancy } from "@/db/floors/occupancy";
import { defaultParkingLayoutDraft, getLatestParkingLayout, parkingLayoutChangeError, persistParkingLayout, resolveParkingLayout, useStoredParkingLayout } from "@/db/floors/parking-layout-store";
import { useSessions } from "@/db/sessions/sessions-store";
import { useSlotTypes } from "@/db/slot-types/slot-types-store";
import { useParkingLotTypes } from "@/db/parking-lot-types/parking-lot-types-store";
import { projectLayout } from "@/db/floors/layout-settings";
import { conflictMessage, layoutsEqual, mergeParkingLayouts } from "@/db/floors/layout-merge";

import { cloneBuildings } from "./parking-editor-model";

type Layout = readonly Building[];
type History = { frames: readonly Layout[]; cursor: number; baseline: Layout | null; developer: boolean; restoredDefaults: Layout | null };
type Options = {
  onPersist: (before: Layout, after: Layout, detail: string) => void;
  onError: (message: string) => void;
  validate?: (before: Layout, after: Layout, restoredDefaults?: Layout) => boolean;
};
const emptyHistory = (): History => ({ frames: [], cursor: -1, baseline: null, developer: false, restoredDefaults: null });

/** Edit and Developer Mode share a draft; only explicit Save publishes it to the durable store. */
export function useParkingEditor({ onPersist, onError, validate }: Options) {
  const saved = useStoredParkingLayout();
  const sessions = useSessions();
  const types = useSlotTypes();
  const lots = useParkingLotTypes();
  const [history, setHistory] = useState<History>(emptyHistory);
  const latest = useRef(history);
  // Update the ref synchronously in handlers, never inside a React state updater that may replay.
  const replace = (next: History) => { latest.current = next; setHistory(next); };
  const current = (): Layout => {
    const state = latest.current;
    return resolveParkingLayout(state.frames[state.cursor] ?? getLatestParkingLayout());
  };
  const draft = history.frames[history.cursor] ?? saved;
  // `layout` is what the admin can save; `buildings` adds the parked cars as occupied slots and is for display only.
  const layout = useMemo(() => projectLayout(draft, types, lots), [draft, types, lots]);
  const buildings = useMemo(() => applyOccupancy(layout, sessions), [layout, sessions]);
  const changed = history.cursor >= 0 && !layoutsEqual(draft, history.baseline);
  const validChange = (before: Layout, after: Layout, restoredDefaults?: Layout) => {
    if (validate && !validate(before, after, restoredDefaults)) return false;
    const error = parkingLayoutChangeError(before, after, restoredDefaults);
    if (!error) return true;
    onError(error); return false;
  };

  const begin = () => {
    if (latest.current.developer) return;
    const data = cloneBuildings(getLatestParkingLayout());
    replace({ frames: [data], cursor: 0, baseline: data, developer: false, restoredDefaults: null });
  };
  const apply = (transform: (source: Layout) => Layout, _detail = "แก้ไขผังที่จอด"): boolean => {
    void _detail; // Draft actions are audited together only after explicit Save succeeds.
    const before = current();
    const after = transform(before);
    if (layoutsEqual(before, after)) return false;
    if (!validChange(before, after)) return false;
    const state = latest.current;
    // Undo/Redo touch only the draft. Save merges its original baseline with the latest store.
    const aligned = state.cursor >= 0 && layoutsEqual(resolveParkingLayout(state.frames[state.cursor]), before);
    const frames = aligned ? state.frames.slice(0, state.cursor + 1) : [cloneBuildings(before)];
    replace({ ...state, frames: [...frames, after], cursor: frames.length, baseline: state.baseline ?? cloneBuildings(before) });
    return true;
  };
  const travel = (direction: -1 | 1): boolean => {
    const state = latest.current;
    const cursor = state.cursor + direction;
    if (cursor < 0 || cursor >= state.frames.length) return false;
    const before = current();
    const after = resolveParkingLayout(state.frames[cursor]);
    if (!validChange(before, after)) return false;
    replace({ ...state, cursor });
    return true;
  };
  const save = (): boolean => {
    const state = latest.current;
    const before = getLatestParkingLayout();
    const base = resolveParkingLayout(state.baseline ?? before);
    const merged = mergeParkingLayouts(base, current(), before);
    if (!merged.layout) { onError(conflictMessage(merged.conflicts, base)); return false; }
    const after = resolveParkingLayout(merged.layout);
    const defaults = state.restoredDefaults ? resolveParkingLayout(state.restoredDefaults) : undefined;
    if (!validChange(before, after, defaults)) return false;
    const result = persistParkingLayout(after, before, defaults);
    if (!result.ok) { onError(result.error); return false; }
    const data = cloneBuildings(result.layout);
    replace({ ...state, frames: [data], cursor: 0, baseline: data, restoredDefaults: null });
    if (!layoutsEqual(before, result.layout)) onPersist(before, result.layout, state.developer ? "Developer: บันทึกผังที่จอด" : "บันทึกผังที่จอด");
    return true;
  };
  const enableDeveloper = () => {
    const state = latest.current;
    if (state.cursor >= 0) { replace({ ...state, developer: true }); return; }
    const data = cloneBuildings(getLatestParkingLayout());
    replace({ frames: [data], cursor: 0, baseline: data, developer: true, restoredDefaults: null });
  };
  const exitDeveloper = () => {
    const data = cloneBuildings(getLatestParkingLayout());
    replace({ frames: [data], cursor: 0, baseline: data, developer: false, restoredDefaults: null });
  };
  const restore = (): boolean => {
    if (!latest.current.developer) return false;
    const restored = defaultParkingLayoutDraft();
    if (!restored.ok) { onError(restored.error); return false; }
    const after = cloneBuildings(restored.layout);
    replace({ frames: [after], cursor: 0, baseline: latest.current.baseline ?? cloneBuildings(getLatestParkingLayout()), developer: true, restoredDefaults: after });
    return true;
  };

  return {
    buildings, layout, changed, developer: history.developer, cursor: history.cursor,
    canUndo: history.cursor > 0, canRedo: history.cursor >= 0 && history.cursor < history.frames.length - 1,
    begin, apply, save, enableDeveloper, exitDeveloper, restore, current,
    undo: () => travel(-1), redo: () => travel(1),
    discard: () => replace(emptyHistory()),
    resetDraft: () => {
      const data = cloneBuildings(getLatestParkingLayout());
      replace({ frames: [data], cursor: 0, baseline: data, developer: latest.current.developer, restoredDefaults: null });
    },
  };
}
