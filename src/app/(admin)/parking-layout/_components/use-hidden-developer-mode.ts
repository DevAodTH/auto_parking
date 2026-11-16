"use client";

import { useEffect, useRef } from "react";
import { editorKey } from "./use-editor-shortcuts";

const SEQUENCE = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a", "Enter"];

/** This deliberately hides test controls; it is not authentication or an access-control boundary. */
export function createDeveloperUnlock() {
  let clicks = 0;
  let progress = 0;
  return {
    get armed() { return clicks >= 5; },
    editClick() { clicks = Math.min(5, clicks + 1); progress = 0; },
    reset() { clicks = 0; progress = 0; },
    key(key: string): boolean {
      if (clicks < 5) return false;
      const normalised = key.length === 1 ? key.toLowerCase() : key;
      if (normalised !== SEQUENCE[progress]) { progress = 0; return false; }
      if (++progress !== SEQUENCE.length) return false;
      clicks = 0;
      progress = 0;
      return true;
    },
  };
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest("textarea, select, [contenteditable]:not([contenteditable='false']), [role='textbox'], [role='combobox']")) return true;
  const input = target.closest("input");
  return input !== null && !["radio", "checkbox", "button", "submit", "reset", "range", "color", "file"].includes(input.type);
}

export function useHiddenDeveloperMode(active: boolean, onUnlock: () => void) {
  const unlock = useRef(createDeveloperUnlock());
  useEffect(() => {
    if (active) return;
    let labelClickPending = false;
    const click = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const target = event.target;
      const control = target.closest("[data-parking-mode-control]");
      const label = target.closest("label");
      const edit = control && (label?.querySelector('input[value="edit"]') || (target instanceof HTMLInputElement && target.value === "edit"));
      // Label activation emits another click on its hidden radio. Direct radio clicks still count.
      if (edit && target instanceof HTMLInputElement && labelClickPending) { labelClickPending = false; return; }
      if (edit) {
        labelClickPending = !(target instanceof HTMLInputElement);
        queueMicrotask(() => { labelClickPending = false; });
        unlock.current.editClick();
      } else { labelClickPending = false; unlock.current.reset(); }
    };
    const keyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target) || !unlock.current.armed || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      // Capture before React Aria: secret arrows must not switch the normal mode radio group.
      const key = editorKey(event);
      if (SEQUENCE.includes(key)) {
        event.preventDefault();
        event.stopPropagation();
      }
      if (event.repeat) return;
      if (unlock.current.key(key)) onUnlock();
    };
    window.addEventListener("keydown", keyDown, true);
    window.addEventListener("click", click, true);
    return () => { window.removeEventListener("keydown", keyDown, true); window.removeEventListener("click", click, true); };
  }, [active, onUnlock]);

  return { reset: () => unlock.current.reset() };
}
