"use client";

import { useEffect, useState } from "react";
import { useOffline } from "next/offline";
import { copy } from "@/content/copy";

/**
 * A small notice at the top of the app while there's no connection (Next.js useOffline), and
 * "You're back online" for a moment when it returns. Saved screens keep working meanwhile.
 */
export function OfflineBanner() {
  const offline = useOffline();
  const [was, setWas] = useState(false);
  const [back, setBack] = useState(false);
  if (offline !== was) {
    setWas(offline);
    setBack(!offline);
  }
  // "Back online" shows for three seconds.
  useEffect(() => {
    if (!back) return;
    const timer = setTimeout(() => setBack(false), 3000);
    return () => clearTimeout(timer);
  }, [back]);
  if (!offline && !back) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-x-0 top-0 z-[60] px-3 pt-[max(env(safe-area-inset-top),0.5rem)] ${offline ? "" : "pointer-events-none"}`}
    >
      <p
        className={`mx-auto flex max-w-xl items-center gap-2 rounded-2xl px-4 py-2.5 text-[0.8125rem] leading-snug shadow-lg ${offline ? "bg-ink text-paper" : "bg-[#2e9e5b] text-white"}`}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {offline ? <path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0M12 19h.01M3 3l18 18" /> : <path d="M5 12.5l4.5 4.5L19 7.5" />}
        </svg>
        {offline ? copy.offline.banner : copy.offline.back}
      </p>
    </div>
  );
}
