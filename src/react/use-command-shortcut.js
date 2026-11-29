/**
 * Batch 2 — keyboard shortcut (Phase 3). `Ctrl/Cmd + K` default `mod+k`.
 *
 * - `shortcut`: `"mod+k"`, `"ctrl+k"`, `"cmd+k"`, `"meta+k"`, custom combos; `false` disables.
 * - `preventDefault` so it doesn't conflict with browser/address-bar `Ctrl/Cmd+K` (Phase 0 no conflict).
 * - Doesn't disrupt other text inputs: modified shortcuts (with mod key) are always allowed;
 *   unmodified shortcuts are ignored while typing in inputs/textarea/contenteditable.
 * - Listener cleaned up on unmount (no leak; Phase 9).
 *
 * @module react/use-command-shortcut
 */

import { useEffect } from "react";

function parseShortcut(shortcut) {
  const parts = String(shortcut)
    .toLowerCase()
    .split("+")
    .map((s) => s.trim());
  const key = parts[parts.length - 1];
  const mods = new Set(parts.slice(0, -1));
  return {
    key,
    mod: mods.has("mod"),
    ctrl: mods.has("ctrl") || mods.has("control"),
    meta: mods.has("meta") || mods.has("cmd") || mods.has("command"),
    shift: mods.has("shift"),
    alt: mods.has("alt"),
  };
}

function isTypingTarget(target) {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

/**
 * @param {string|false|null} shortcut e.g. "mod+k". `false` disables.
 * @param {() => void} handler
 */
export function useCommandShortcut(shortcut, handler) {
  useEffect(() => {
    if (!shortcut) return undefined;
    const combo = parseShortcut(shortcut);

    const onKeyDown = (event) => {
      const key = (event.key ?? "").toLowerCase();
      if (key !== combo.key.toLowerCase()) return;

      const modPressed = event.ctrlKey || event.metaKey;
      const ctrlPressed = event.ctrlKey;
      const metaPressed = event.metaKey;

      if (combo.mod) {
        if (!modPressed) return;
      } else {
        if (combo.ctrl !== ctrlPressed) return;
        if (combo.meta !== metaPressed) return;
      }
      if (combo.shift !== event.shiftKey) return;
      if (combo.alt !== event.altKey) return;

      // unmodified shortcuts shouldn't hijack typing; modified (Ctrl/Cmd+K) always allowed
      const hasMod = modPressed || combo.ctrl || combo.meta || combo.mod || combo.alt;
      if (!hasMod && isTypingTarget(event.target)) return;

      event.preventDefault(); // no conflict with browser/host
      event.stopPropagation?.();
      handler();
    };

    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true); // cleanup; no leak
  }, [shortcut, handler]);
}
