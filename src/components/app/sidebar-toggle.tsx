"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "@/components/dc/icons";
import { SIDEBAR_KEY } from "@/lib/sidebar-pref";

/* Desktop switch in the top bar that hides or shows the side menu. How the choice is stored: lib/sidebar-pref.ts. */

const listeners = new Set<() => void>();
const isHidden = () => document.documentElement.dataset.sidebar === "hidden";

function apply(hidden: boolean) {
  if (hidden) document.documentElement.dataset.sidebar = "hidden";
  else delete document.documentElement.dataset.sidebar;
  listeners.forEach((l) => l());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  // Another tab changed it: follow along.
  const onStorage = (e: StorageEvent) => { if (e.key === SIDEBAR_KEY) apply(e.newValue === "hidden"); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(fn); window.removeEventListener("storage", onStorage); };
}

export function SidebarToggle() {
  const hidden = useSyncExternalStore(subscribe, isHidden, () => false);
  const toggle = () => {
    const next = !isHidden();
    apply(next);
    try { localStorage.setItem(SIDEBAR_KEY, next ? "hidden" : "shown"); } catch { /* storage blocked: it still toggles for this page */ }
  };
  const label = hidden ? "Show menu" : "Hide menu";
  return (
    <button type="button" onClick={toggle} aria-controls="app-sidebar" aria-expanded={!hidden} aria-label={label} title={label}
      className="flex size-10 shrink-0 items-center justify-center rounded-full text-ink hover:bg-sand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
      <Icon name="sidebar" size={22} />
    </button>
  );
}
