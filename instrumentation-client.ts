// Runs in the browser before the page becomes interactive (Next.js instrumentation-client).

/**
 * The membership card is sized in --cqw, 1% of the card's width (app/globals.css). Browsers with
 * container query units get "1cqw"; older Safari (iOS 15) has none, so each card gets the value
 * in px here, kept up to date as the card resizes.
 */
function cardUnitsForOldSafari() {
  if (typeof window === "undefined" || typeof ResizeObserver === "undefined") return;
  if (window.CSS?.supports?.("width", "1cqw")) return;

  const SELECTOR = ".member-card, .app-intro-card";
  const seen = new WeakSet<Element>();
  const ro = new ResizeObserver((entries) => {
    for (const e of entries) (e.target as HTMLElement).style.setProperty("--cqw", `${e.contentRect.width / 100}px`);
  });
  const scan = () =>
    document.querySelectorAll(SELECTOR).forEach((el) => {
      if (seen.has(el)) return;
      seen.add(el);
      (el as HTMLElement).style.setProperty("--cqw", `${el.getBoundingClientRect().width / 100}px`);
      ro.observe(el);
    });

  const start = () => {
    scan();
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start, { once: true });
}

cardUnitsForOldSafari();
