"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Makes a one-row textarea grow with its text, Instagram-style: one line to start, a line
 * more as you type, up to the textarea's CSS max-height, then it scrolls inside. It shrinks
 * back when the text is deleted or the form is reset after sending.
 *
 * With `trackComposer`, the composer's height is also published as the CSS variable
 * --composer-h on <html>, so the conversation above (.chat-main) leaves room for it and the
 * newest message stays in view while the box grows. Pass `on` when the textarea only mounts
 * later (the edit box), so the hook attaches once it is there.
 */
/** What scrolls a conversation: its own box (main.chat-main, components/messenger.css), else the page. */
export function chatScroller(): HTMLElement {
  return document.querySelector<HTMLElement>("main.chat-main") ?? document.documentElement;
}

export function useAutoGrow({ trackComposer = false, on = true } = {}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  const fit = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const box = chatScroller();
    const atBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 80;
    el.style.height = "auto";
    const max = parseFloat(getComputedStyle(el).maxHeight) || Infinity;
    const next = Math.min(el.scrollHeight, max);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden";
    // Keep the latest message visible as the box grows over the conversation.
    if (atBottom) box.scrollTo({ top: box.scrollHeight });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!on || !el) return;
    fit();
    el.addEventListener("input", fit);
    // form.reset() fires "reset" before the value clears, so measure on the next frame.
    const form = el.form;
    const onReset = () => requestAnimationFrame(fit);
    form?.addEventListener("reset", onReset);

    let observer: ResizeObserver | undefined;
    const composer = trackComposer ? form : null;
    if (composer && typeof ResizeObserver !== "undefined") {
      const root = document.documentElement;
      observer = new ResizeObserver(() =>
        root.style.setProperty("--composer-h", `${composer.offsetHeight}px`),
      );
      observer.observe(composer);
    }
    return () => {
      el.removeEventListener("input", fit);
      form?.removeEventListener("reset", onReset);
      observer?.disconnect();
      if (composer)
        document.documentElement.style.removeProperty("--composer-h");
    };
  }, [fit, trackComposer, on]);

  return ref;
}
