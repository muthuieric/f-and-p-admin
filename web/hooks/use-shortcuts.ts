"use client";

import { useEffect, useRef } from "react";

export type Shortcuts = Record<string, () => void>;

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

/**
 * Single keys ("n", "/") or two-key sequences ("g s"). Ignored while typing, while a
 * dialog or menu is open, and with Ctrl/Cmd/Alt, so browser shortcuts keep working.
 */
export function useShortcuts(shortcuts: Shortcuts) {
  const latest = useRef(shortcuts);
  useEffect(() => {
    latest.current = shortcuts;
  });
  useEffect(() => {
    let prefix = "";
    let timer: ReturnType<typeof setTimeout>;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector('[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]')) return;
      const map = latest.current;
      const combo = prefix ? `${prefix} ${e.key}` : e.key;
      prefix = "";
      clearTimeout(timer);
      if (map[combo]) {
        e.preventDefault();
        map[combo]();
      } else if (Object.keys(map).some((k) => k.startsWith(`${e.key} `))) {
        prefix = e.key;
        timer = setTimeout(() => (prefix = ""), 1200);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(timer);
    };
  }, []);
}
