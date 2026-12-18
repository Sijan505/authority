"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** One of the app's main screens, left to right, with the name shown while swiping towards it. */
export type SwipeScreen = { href: string; label: string; /** No swiping away from this screen (tapping a tab still works). */ stay?: boolean };

const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)"; // settles softly, like a native screen change
const EASE_IN = "cubic-bezier(0.5, 0, 0.75, 0)";
const SPRING = "cubic-bezier(0.34, 1.4, 0.64, 1)"; // a small overshoot when a swipe is let go

/**
 * Swipe sideways between the app's main screens, like Instagram. While dragging, the screen lifts
 * into a card (a little smaller, rounded, shadowed) over a darker backdrop, and a pill on the side
 * being revealed names the next screen; it turns gold once letting go will move there (with a tick
 * of vibration where the phone allows). Let go and the card glides away while the next screen sweeps
 * in from the same side and settles; let go early and it springs back. Tapping a tab slides the same
 * way. Touch only; the page's own sideways rails, inputs, the screen edges (the phone's back gesture)
 * and anything marked data-no-swipe keep their gestures. With reduced motion, screens change without
 * the movement.
 */
export function useSwipeTabs(screens: SwipeScreen[], enabled: boolean) {
  const router = useRouter();
  const pathname = usePathname();
  const screensRef = useRef(screens);
  const prevPath = useRef(pathname);
  // Direction of the screen change in progress: 1 = to the next screen, -1 = to the previous one.
  const pending = useRef<{ dir: number; at: number } | null>(null);
  const key = screens.map((s) => `${s.href}=${s.label}`).join("|");

  useEffect(() => {
    screensRef.current = screens;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the screens only change with key
  }, [key]);

  const indexOf = (path: string) => screensRef.current.findIndex((s) => s.href === path);
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const main = () => document.querySelector("main") as HTMLElement | null;

  // Neighbours load ahead, so a swipe lands on a ready screen.
  useEffect(() => {
    if (!enabled) return;
    const i = screensRef.current.findIndex((s) => s.href === pathname);
    if (i < 0) return;
    for (const j of [i - 1, i + 1]) {
      const s = screensRef.current[j];
      if (s) router.prefetch(s.href);
    }
  }, [enabled, key, pathname, router]);

  // A new screen sweeps in from the side it came from (after a swipe or a tab tap).
  useEffect(() => {
    const from = prevPath.current;
    prevPath.current = pathname;
    document.documentElement.classList.remove("swiping");
    if (!enabled || from === pathname) return;
    const el = main();
    if (!el) return;
    clearInline(el);
    const a = indexOf(from);
    const b = indexOf(pathname);
    const swiped = pending.current && Date.now() - pending.current.at < 4000 ? pending.current.dir : 0;
    const dir = swiped || (a >= 0 && b >= 0 ? Math.sign(b - a) : 0);
    pending.current = null;
    if (!dir || reduced()) return;
    const w = window.innerWidth;
    el.style.transformOrigin = originFor();
    const anim = el.animate(
      swiped
        ? [
            { transform: `translateX(${dir * w * 0.42}px) scale(0.94)`, opacity: 0.35, borderRadius: "22px" },
            { transform: "translateX(0) scale(1)", opacity: 1, borderRadius: "0px" },
          ]
        : [
            { transform: `translateX(${dir * 56}px)`, opacity: 0 },
            { transform: "translateX(0)", opacity: 1 },
          ],
      { duration: swiped ? 460 : 320, easing: EASE_OUT },
    );
    anim.onfinish = anim.oncancel = () => el.style.removeProperty("transform-origin");
     
  }, [pathname, enabled]);

  // The gesture itself.
  useEffect(() => {
    if (!enabled) return;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastT = 0;
    let velocity = 0;
    let dx = 0;
    let mode: "idle" | "deciding" | "dragging" | "off" = "idle";
    let el: HTMLElement | null = null;
    let prev: SwipeScreen | undefined;
    let next: SwipeScreen | undefined;
    let armed = false;
    const pill = makePill();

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
      if (i < 0 || screensRef.current[i].stay || blocked(e.target)) return;
      el = main();
      if (!el) return;
      prev = screensRef.current[i - 1];
      next = screensRef.current[i + 1];
      startX = lastX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      lastT = performance.now();
      velocity = 0;
      dx = 0;
      armed = false;
      // A swipe that starts at the very edge belongs to the phone (iOS back gesture).
      mode = startX < 16 || startX > window.innerWidth - 16 ? "off" : "deciding";
    };

    const onMove = (e: TouchEvent) => {
      if (mode === "off" || mode === "idle" || !el) return;
      const cx = e.touches[0].clientX;
      const x = cx - startX;
      const y = e.touches[0].clientY - startY;
      if (mode === "deciding") {
        if (Math.abs(x) < 10 && Math.abs(y) < 10) return;
        if (Math.abs(x) < Math.abs(y) * 1.3) {
          mode = "off"; // a scroll, not a swipe
          return;
        }
        mode = "dragging";
        lift(el);
        document.documentElement.classList.add("swiping");
      }
      // The screen finished loading and was replaced mid-drag: carry on with the new one.
      if (!el.isConnected) {
        const fresh = main();
        if (!fresh) return;
        el = fresh;
        lift(el);
      }
      e.preventDefault();
      const now = performance.now();
      velocity = 0.7 * velocity + 0.3 * ((cx - lastX) / Math.max(1, now - lastT));
      lastX = cx;
      lastT = now;

      const w = window.innerWidth;
      const target = x < 0 ? next : prev;
      // Past the first or last screen the page only gives a little, like a rubber band.
      dx = target ? x : Math.sign(x) * Math.min(w * 0.18, Math.abs(x) * 0.3);
      const p = Math.min(1, Math.abs(dx) / w);
      el.style.transform = `translateX(${dx}px) scale(${1 - 0.07 * Math.min(1, p * 2.2)})`;
      el.style.borderRadius = `${Math.round(22 * Math.min(1, p * 3))}px`;
      el.style.boxShadow = `0 18px 48px -12px rgb(29 27 24 / ${(0.28 * Math.min(1, p * 3)).toFixed(3)})`;

      const nowArmed = !!target && willGo(dx, velocity, w);
      if (nowArmed && !armed) navigator.vibrate?.(8);
      armed = nowArmed;
      pill.show(target?.label ?? null, x < 0 ? "right" : "left", Math.min(1, Math.abs(dx) / (w * 0.28)), armed);
    };

    const onEnd = () => {
      if (mode !== "dragging" || !el) {
        mode = "idle";
        return;
      }
      mode = "idle";
      if (!el.isConnected) el = main() ?? el;
      const node = el;
      const w = window.innerWidth;
      const target = dx < 0 ? next : prev;
      const go = !!target && willGo(dx, velocity, w);
      pill.hide();
      node.style.willChange = "";
      if (!go || !target) {
        // Spring back into place.
        node.style.transition = `transform 420ms ${SPRING}, border-radius 300ms ease, box-shadow 300ms ease`;
        node.style.transform = "";
        node.style.borderRadius = "";
        node.style.boxShadow = "";
        window.setTimeout(() => {
          if (mode !== "idle") return;
          if (node.isConnected) clearInline(node);
          document.documentElement.classList.remove("swiping");
        }, 440);
        return;
      }
      const dir = dx < 0 ? 1 : -1;
      pending.current = { dir, at: Date.now() };
      if (reduced()) {
        clearInline(node);
        document.documentElement.classList.remove("swiping");
        router.push(target.href);
        return;
      }
      // The card glides away; a fast flick leaves a little quicker.
      const ms = Math.round(Math.max(170, Math.min(260, 260 - Math.abs(velocity) * 60)));
      node.style.transition = `transform ${ms}ms ${EASE_IN}, opacity ${ms}ms ease`;
      node.style.transform = `translateX(${-dir * w * 0.92}px) scale(0.9)`;
      node.style.opacity = "0";
      router.push(target.href);
      // If the next screen is slow or the move fails, never leave this one stuck off-screen.
      window.setTimeout(() => {
        if (window.location.pathname !== target.href && node.isConnected) {
          node.style.transition = `transform 320ms ${EASE_OUT}, opacity 320ms ease`;
          node.style.transform = "";
          node.style.opacity = "";
          node.style.borderRadius = "";
          node.style.boxShadow = "";
          document.documentElement.classList.remove("swiping");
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
      pill.remove();
    };
     
  }, [enabled, router]);
}

/** Past a third of the width, or a quick flick that has moved a little. */
function willGo(dx: number, velocity: number, w: number) {
  return Math.abs(dx) > w / 3 || (Math.abs(velocity) > 0.45 && Math.sign(velocity) === Math.sign(dx) && Math.abs(dx) > 40);
}

/** Scale around the middle of what's on screen, not the middle of a long page. */
function originFor() {
  return `50% ${Math.round(window.scrollY + window.innerHeight / 2)}px`;
}

/** Ready a screen to follow the finger. */
function lift(el: HTMLElement) {
  el.getAnimations().forEach((a) => a.cancel());
  el.style.transition = "none";
  el.style.willChange = "transform";
  el.style.transformOrigin = originFor();
  el.style.overflow = "hidden";
  // The screen is see-through; while lifted it needs its own paper to read as a card.
  el.style.backgroundColor = "var(--color-ivory)";
}

function clearInline(el: HTMLElement) {
  for (const p of ["transition", "transform", "opacity", "border-radius", "box-shadow", "overflow", "will-change", "transform-origin", "background-color"]) el.style.removeProperty(p);
}

/** The pill naming the next screen, fixed at the side being revealed. */
function makePill() {
  let node: HTMLDivElement | null = null;
  const get = () => {
    if (!node) {
      node = document.createElement("div");
      node.className = "swipe-pill";
      node.setAttribute("aria-hidden", "true");
      document.body.appendChild(node);
    }
    return node;
  };
  return {
    show(label: string | null, side: "left" | "right", progress: number, armed: boolean) {
      const n = get();
      n.style.removeProperty("transition");
      if (!label) {
        n.style.opacity = "0";
        return;
      }
      if (n.dataset.label !== `${side}:${label}`) {
        n.dataset.label = `${side}:${label}`;
        n.textContent = side === "right" ? `${label}  ›` : `‹  ${label}`;
      }
      n.dataset.side = side;
      n.dataset.armed = armed ? "1" : "";
      const shift = (1 - progress) * 28 * (side === "right" ? 1 : -1);
      n.style.transform = `translate(${shift}px, -50%) scale(${armed ? 1.06 : 1})`;
      n.style.opacity = String(Math.min(1, progress * 1.4));
    },
    hide() {
      if (!node) return;
      node.style.transition = "opacity 220ms ease";
      node.style.opacity = "0";
    },
    remove() {
      node?.remove();
      node = null;
    },
  };
}
