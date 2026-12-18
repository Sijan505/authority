"use client";

import { useEffect } from "react";

/**
 * Keeps bottom bars (the message and comment composers) in one place when the phone keyboard
 * opens. Publishes on <html>:
 *  - `--kb`: how much of the bottom of the screen the keyboard covers (0 when closed), from
 *    the visual viewport, which shrinks under the keyboard on iPhone and Android alike;
 *  - `kb-open`: while a text box is being typed in on a touch screen, so the tab bar can step
 *    aside and the composer can sit straight on top of the keyboard (components/no-zoom.css).
 */
export function useKeyboardInset() {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    if (!vv || !window.matchMedia("(pointer: coarse)").matches) return;

    const typing = () => {
      const el = document.activeElement;
      return !!el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !/^(checkbox|radio|button|submit|file|range|color)$/.test((el as HTMLInputElement).type)));
    };
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const covered = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
        root.style.setProperty("--kb", `${covered}px`);
        root.classList.toggle("kb-open", typing() && covered > 0);
      });
    };
    // Focus changes come a moment before the keyboard finishes moving; the viewport events follow.
    const onFocus = () => window.setTimeout(update, 50);

    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onFocus);
    update();
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onFocus);
      root.style.removeProperty("--kb");
      root.classList.remove("kb-open");
    };
  }, []);
}
