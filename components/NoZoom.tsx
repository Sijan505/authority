"use client";

import { useEffect } from "react";

/**
 * Keeps the app at 1:1, like a native app. The viewport meta (app/app/layout.tsx) covers
 * Android and the zoom iPhone does on focusing a field; Safari ignores user-scalable=no for
 * pinches, so those are stopped here, along with ctrl+scroll, trackpad pinch and ctrl +/-
 * on desktop. Double-tap zoom is off through touch-action: manipulation (globals.css).
 */
export function NoZoom() {
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    const pinch = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey) e.preventDefault();
    };
    const keys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ["+", "-", "=", "0"].includes(e.key)) e.preventDefault();
    };
    const opts = { passive: false } as const;
    document.addEventListener("gesturestart", stop, opts);
    document.addEventListener("gesturechange", stop, opts);
    document.addEventListener("gestureend", stop, opts);
    document.addEventListener("touchmove", pinch, opts);
    window.addEventListener("wheel", wheel, opts);
    window.addEventListener("keydown", keys);
    return () => {
      document.removeEventListener("gesturestart", stop);
      document.removeEventListener("gesturechange", stop);
      document.removeEventListener("gestureend", stop);
      document.removeEventListener("touchmove", pinch);
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", keys);
    };
  }, []);
  return null;
}
