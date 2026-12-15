"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { FLASH_COOKIE, NO_CONNECTION, toast, toastStore, type Toast } from "@/lib/admin-toast";

const NO_TOASTS: Toast[] = [];
const noToasts = () => NO_TOASTS;

const LIFETIME: Record<Toast["kind"], number | null> = { success: 4000, warning: 8000, error: null };

// accent: border and icon; ink: the heading, dark enough for small text (WCAG AA on the card colour).
const STYLE: Record<Toast["kind"], { card: string; accent: string; ink: string; title: string; icon: string }> = {
  success: { card: "bg-[#fcfbf0] border-[#b07a14]", accent: "#b07a14", ink: "#7a5208", title: "Saved", icon: "M5 12.5l4.5 4.5L19 7.5" },
  warning: { card: "bg-[#fff8e6] border-[#c27c0e]", accent: "#c27c0e", ink: "#7a4a00", title: "Needs attention", icon: "M12 4l9 16H3zM12 10v4M12 17h.01" },
  error: { card: "bg-[#fdf0ee] border-[#b42318]", accent: "#b42318", ink: "#a11d13", title: "Not saved", icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 9l6 6M15 9l-6 6" },
};

function readFlash() {
  const raw = document.cookie.split("; ").find((c) => c.startsWith(`${FLASH_COOKIE}=`));
  if (!raw) return;
  document.cookie = `${FLASH_COOKIE}=; path=/; max-age=0; samesite=lax`;
  try {
    const value = raw.slice(FLASH_COOKIE.length + 1);
    const { kind, message } = JSON.parse(value.startsWith("%7B") ? decodeURIComponent(value) : value) as {
      kind: Toast["kind"];
      message: string;
    };
    if (kind in STYLE && typeof message === "string") toast[kind](message);
  } catch {
    // A broken cookie is simply dropped.
  }
}

function ToastCard({ t }: { t: Toast }) {
  const s = STYLE[t.kind];
  const life = LIFETIME[t.kind];
  const [paused, setPaused] = useState(false);
  const left = useRef(life ?? 0);

  useEffect(() => {
    if (life === null || paused) return;
    const started = Date.now();
    const timer = window.setTimeout(() => toast.dismiss(t.id), left.current);
    return () => {
      window.clearTimeout(timer);
      left.current = Math.max(800, left.current - (Date.now() - started));
    };
  }, [life, paused, t.id]);

  return (
    <div
      role={t.kind === "error" ? "alert" : "status"}
      aria-live={t.kind === "error" ? "assertive" : "polite"}
      aria-atomic="true"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`admin-toast pointer-events-auto flex w-full items-start gap-3 rounded-xl border border-l-4 px-4 py-3 text-[#2e1209] shadow-lg ${s.card}`}
    >
      <svg viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0" fill="none" stroke={s.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={s.icon} />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="text-[0.8125rem] font-semibold uppercase tracking-wide" style={{ color: s.ink }}>
          {s.title}
        </p>
        <p className="mt-0.5 break-words text-[0.9375rem] leading-snug">{t.message}</p>
      </div>
      <button
        type="button"
        onClick={() => toast.dismiss(t.id)}
        aria-label="Close notification"
        className="-mr-1 -mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full text-[#2e1209]/70 hover:bg-black/5 hover:text-[#2e1209] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b07a14]"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}

/**
 * The admin popups: top-right on wide screens, across the top on phones, at most three.
 * The stack never covers the page: only the cards themselves take clicks.
 */
export function AdminToaster() {
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.get, noToasts);
  const pathname = usePathname();

  useEffect(() => toastStore.mount(), []);

  // Messages from actions that redirect, or that return nothing, arrive in a short-lived cookie.
  useEffect(() => {
    readFlash();
    const timer = window.setInterval(readFlash, 600);
    return () => window.clearInterval(timer);
  }, [pathname]);

  // Offline: stop the submit before it starts, so the form keeps what was typed.
  useEffect(() => {
    const guard = (e: SubmitEvent) => {
      if (navigator.onLine) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      toast.error(NO_CONNECTION);
    };
    window.addEventListener("submit", guard, true);
    return () => window.removeEventListener("submit", guard, true);
  }, []);

  return (
    <div
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex flex-col items-stretch gap-2 p-3 sm:inset-x-auto sm:right-0 sm:top-0 sm:w-[24rem] sm:p-4"
    >
      {toasts.map((t) => (
        <ToastCard key={t.id} t={t} />
      ))}
    </div>
  );
}
