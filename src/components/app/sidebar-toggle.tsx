"use client";

import { useEffect } from "react";
import { Icon } from "@/components/dc/icons";
import { SIDEBAR_KEY } from "@/lib/sidebar-pref";

/*
 * Desktop switches for the side menu (how the choice is stored: lib/sidebar-pref.ts).
 * "bar": the collapse icon at the right of the menu's top block, shown while the menu is open.
 * "tab": a small tab on the left edge of the screen, halfway down, shown while the menu is hidden.
 * Which one shows is pure CSS (the menu-hidden: variant), so the right one is there from the first paint.
 */

const HIDE_ID = "sidebar-hide";
const SHOW_ID = "sidebar-show";

function apply(hidden: boolean) {
  if (hidden) document.documentElement.dataset.sidebar = "hidden";
  else delete document.documentElement.dataset.sidebar;
}

function toggle() {
  const hide = document.documentElement.dataset.sidebar !== "hidden";
  apply(hide);
  try { localStorage.setItem(SIDEBAR_KEY, hide ? "hidden" : "shown"); } catch { /* storage blocked: it still toggles for this page */ }
  // The button just pressed is now hidden: hand focus to the one that replaced it, so keyboard users are not dropped.
  document.getElementById(hide ? SHOW_ID : HIDE_ID)?.focus();
}

export function SidebarToggle({ place }: { place: "bar" | "tab" }) {
  // Another tab changed the choice: follow along. One listener is enough, so only the tab registers it.
  useEffect(() => {
    if (place !== "tab") return;
    const onStorage = (e: StorageEvent) => { if (e.key === SIDEBAR_KEY) apply(e.newValue === "hidden"); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [place]);

  if (place === "bar") {
    return (
      <button id={HIDE_ID} type="button" onClick={toggle} aria-controls="app-sidebar" aria-expanded="true" aria-label="Hide menu" title="Hide menu"
        className="flex size-9 shrink-0 items-center justify-center rounded-tile text-stone hover:bg-sand hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink lg:menu-hidden:hidden">
        <Icon name="sidebarClose" size={20} strokeWidth={1.9} />
      </button>
    );
  }
  return (
    <button id={SHOW_ID} type="button" onClick={toggle} aria-controls="app-sidebar" aria-expanded="false" aria-label="Show menu" title="Show menu"
      className="fixed left-0 top-1/2 z-30 hidden h-12 w-[38px] -translate-y-1/2 items-center justify-center rounded-r-[14px] border border-l-0 border-line bg-card text-ink shadow-[0_6px_18px_rgba(29,25,20,.10)] hover:bg-sand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink lg:menu-hidden:flex">
      <Icon name="sidebarOpen" size={20} strokeWidth={1.9} />
    </button>
  );
}
