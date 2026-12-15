"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Swipe sideways between the app's main screens, like Instagram: the screen follows the finger,
 * slides away past a third of the width (or on a quick flick), and the next one slides in from
 * the side it came from. Tapping a tab slides the same way. Touch only; the page's own sideways
 * rails, inputs and anything marked data-no-swipe keep their gestures. Off with reduced motion
 * (swipes still change screens, without the slide).
 *
 * The order, left to right: Home, the member's field, Connect's three screens (Messages, Members,
 * Events), Concierge, Account. A swipe only starts on one of those exact paths.
 */
export function useSwipeTabs(fieldHref: string, enabled: boolean) {
  const router = useRouter();
  const pathname = usePathname();
  const order = ["/app", fieldHref, "/app/messages", "/app/members", "/app/events", "/app/concierge", "/app/account"];
  const orderRef = useRef(order);
  const prevPath = useRef(pathname);
  // Direction of the screen change in progress: 1 = to the next screen, -1 = to the previous one.
  const pending = useRef<{ dir: number; at: number } | null>(null);

  useEffect(() => {
    orderRef.current = order;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the order only changes with fieldHref
  }, [fieldHref]);

  const indexOf = (path: string) => orderRef.current.indexOf(path);
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const main = () => document.querySelector("main") as HTMLElement | null;

  // Neighbours load ahead, so a swipe lands on a ready screen.
  useEffect(() => {
    if (!enabled) return;
    const i = order.indexOf(pathname);
    if (i < 0) return;
    for (const j of [i - 1, i + 1]) if (order[j]) router.prefetch(order[j]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the order only changes with fieldHref
  }, [enabled, fieldHref, pathname, router]);

  // A new screen slides in from the side it came from (after a swipe or a tab tap).
  useEffect(() => {
    const from = prevPath.current;
    prevPath.current = pathname;
    if (!enabled || from === pathname) return;
    const el = main();
    if (!el) return;
    el.style.transition = "";
    el.style.transform = "";
    el.style.opacity = "";
    const a = indexOf(from);
    const b = indexOf(pathname);
    const dir = pending.current && Date.now() - pending.current.at < 4000 ? pending.current.dir : a >= 0 && b >= 0 ? Math.sign(b - a) : 0;
    pending.current = null;
    if (!dir || reduced()) return;
    el.animate(
      [
        { transform: `translateX(${dir * 48}px)`, opacity: 0 },
        { transform: "translateX(0)", opacity: 1 },
      ],
      { duration: 280, easing: "cubic-bezier(0.22, 0.8, 0.24, 1)" },
    );
  }, [pathname, enabled]);

  // The gesture itself.
  useEffect(() => {
    if (!enabled) return;
    let startX = 0;
    let startY = 0;
    let startT = 0;
    let dx = 0;
    let mode: "idle" | "deciding" | "dragging" | "off" = "idle";
    let el: HTMLElement | null = null;
    let prev: string | undefined;
    let next: string | undefined;

    const blocked = (target: EventTarget | null) => {
      for (let n = target as HTMLElement | null; n && n !== document.body; n = n.parentElement) {
        if (n.matches("input, textarea, select, [contenteditable=''], [contenteditable='true'], [data-no-swipe], dialog")) return true;
        const ox = getComputedStyle(n).overflowX;
        if ((ox === "auto" || ox === "scroll") && n.scrollWidth > n.clientWidth + 1) return true;
      }
      return false;
    };

    const onStart = (e: TouchEvent) => {
      mode = "off";
      if (e.touches.length !== 1) return;
      const i = indexOf(window.location.pathname);
      if (i < 0 || blocked(e.target)) return;
      el = main();
      if (!el) return;
      prev = orderRef.current[i - 1];
      next = orderRef.current[i + 1];
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      startT = performance.now();
      dx = 0;
      // A swipe that starts at the very edge belongs to the phone (iOS back gesture).
      mode = startX < 16 || startX > window.innerWidth - 16 ? "off" : "deciding";
    };

    const onMove = (e: TouchEvent) => {
      if (mode === "off" || mode === "idle" || !el) return;
      const x = e.touches[0].clientX - startX;
      const y = e.touches[0].clientY - startY;
      if (mode === "deciding") {
        if (Math.abs(x) < 10 && Math.abs(y) < 10) return;
        if (Math.abs(x) < Math.abs(y) * 1.3) {
          mode = "off"; // a scroll, not a swipe
          return;
        }
        mode = "dragging";
        el.style.transition = "none";
        el.style.willChange = "transform";
      }
      e.preventDefault();
      // Past the first or last screen the page only gives a little, like a rubber band.
      const target = x < 0 ? next : prev;
      dx = target ? x : x * 0.25;
      el.style.transform = `translateX(${dx}px)`;
      el.style.opacity = String(1 - Math.min(0.35, Math.abs(dx) / window.innerWidth / 2));
    };

    const onEnd = () => {
      if (mode !== "dragging" || !el) {
        mode = "idle";
        return;
      }
      mode = "idle";
      const node = el;
      const w = window.innerWidth;
      const speed = Math.abs(dx) / Math.max(1, performance.now() - startT);
      const target = dx < 0 ? next : prev;
      const go = !!target && (Math.abs(dx) > w / 3 || (speed > 0.5 && Math.abs(dx) > 40));
      node.style.willChange = "";
      if (!go || !target) {
        node.style.transition = "transform 220ms cubic-bezier(0.22, 0.8, 0.24, 1), opacity 220ms ease";
        node.style.transform = "";
        node.style.opacity = "";
        return;
      }
      const dir = dx < 0 ? 1 : -1;
      pending.current = { dir, at: Date.now() };
      if (reduced()) {
        node.style.transition = node.style.transform = node.style.opacity = "";
        router.push(target);
        return;
      }
      node.style.transition = "transform 180ms cubic-bezier(0.4, 0, 1, 1), opacity 180ms ease";
      node.style.transform = `translateX(${-dir * w}px)`;
      node.style.opacity = "0";
      router.push(target);
      // If the next screen is slow or the move fails, never leave this one stuck off-screen.
      window.setTimeout(() => {
        if (window.location.pathname !== target && node.isConnected) {
          node.style.transition = "transform 220ms ease, opacity 220ms ease";
          node.style.transform = "";
          node.style.opacity = "";
        }
      }, 3000);
    };

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd, { passive: true });
    document.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
    };
  }, [enabled, router]);
}
