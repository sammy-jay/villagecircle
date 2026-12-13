/*
 * The desktop "hide the side menu" choice. It lives on <html data-sidebar="hidden"> so every dashboard page picks it up,
 * and in localStorage so it survives reloads. The CSS side is the `menu-hidden:` Tailwind variant (tailwind.config.ts);
 * the switch is SidebarToggle in the top bar.
 */

export const SIDEBAR_KEY = "vc-sidebar";

/** Runs in <head> before the page paints, so a hidden menu never flashes in and out. Kept tiny and dependency-free. */
export const SIDEBAR_SCRIPT = `try{if(localStorage.getItem("${SIDEBAR_KEY}")==="hidden")document.documentElement.dataset.sidebar="hidden"}catch(e){}`;
