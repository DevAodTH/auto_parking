"use client";
import { useEffect } from "react";

export function editorKey(event: Pick<KeyboardEvent, "key" | "code">): string {
  return /^[a-z]$/i.test(event.key) ? event.key.toLowerCase()
    : /^Key[A-Z]$/.test(event.code) ? event.code.slice(3).toLowerCase() : event.key;
}

export function useEditorShortcuts(enabled: boolean, actions: {
  copy: () => void; paste: () => void; remove: () => void; undo: () => void; redo: () => void;
  duplicate: () => void; selectAll: () => void; clear: () => void; save: () => void;
}) {
  useEffect(() => {
    if (!enabled) return;
    const keydown = (event: KeyboardEvent) => {
      const target = event.target;
      if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      if (target instanceof Element) {
        if (target.closest('textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"]')) return;
        const input = target.closest("input");
        if (input && !["radio", "checkbox", "button", "submit", "reset", "range", "color", "file"].includes(input.type)) return;
      }
      // Thai keyboard layouts emit Thai event.key values for Ctrl+C/V/etc.
      // Keep logical Latin shortcuts, falling back to their physical key when another layout is active.
      const key = editorKey(event).toLowerCase();
      const modifier = event.ctrlKey || event.metaKey;
      let action: (() => void) | undefined;
      if (modifier) action = key === "c" ? actions.copy : key === "v" ? actions.paste : key === "z" ? event.shiftKey ? actions.redo : actions.undo : key === "y" ? actions.redo : key === "d" ? actions.duplicate : key === "a" ? actions.selectAll : key === "s" ? actions.save : undefined;
      else action = key === "delete" || key === "backspace" ? actions.remove : key === "escape" ? actions.clear : undefined;
      if (action) { event.preventDefault(); action(); }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [enabled, actions]);
}
