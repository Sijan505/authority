"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ADMIN_THEME_KEY } from "@/lib/admin-theme";

type Theme = "light" | "dark";
const CHANGE = "authority:admin-theme";

const read = (): Theme => {
  try {
    return window.localStorage.getItem(ADMIN_THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
};
const subscribe = (cb: () => void) => {
  window.addEventListener(CHANGE, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(CHANGE, cb);
    window.removeEventListener("storage", cb);
  };
};

const SUN = "M12 4V2.5M12 21.5V20M4 12H2.5M21.5 12H20M6.3 6.3 5.2 5.2M18.8 18.8l-1.1-1.1M6.3 17.7l-1.1 1.1M18.8 5.2l-1.1 1.1M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z";
const MOON = "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z";

/** Light / dark switch for the admin console: a sun or moon icon beside the activity bell (components/AdminNav.tsx). */
export function AdminThemeToggle() {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);
  const dark = theme === "dark";

  // Keep the page in step with the saved choice (another tab, or the first render).
  useEffect(() => {
    document.documentElement.dataset.adminTheme = theme;
  }, [theme]);

  const toggle = () => {
    const next: Theme = dark ? "light" : "dark";
    try {
      window.localStorage.setItem(ADMIN_THEME_KEY, next);
    } catch {}
    document.documentElement.dataset.adminTheme = next;
    window.dispatchEvent(new Event(CHANGE));
  };

  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="grid h-9 w-9 place-items-center rounded-full text-mute hover:bg-gold-pale hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-tika"
    >
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={dark ? SUN : MOON} />
      </svg>
    </button>
  );
}
