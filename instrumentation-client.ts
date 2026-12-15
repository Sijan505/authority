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

/**
 * Offline support (public/sw.js): saves screens as they're opened so the app opens with no
 * connection. Inside the app, the main tabs are saved in the background now and then, so they
 * work offline even before a member has opened them. Production only: in development the
 * service worker would serve stale code.
 */
function offlineSupport() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
  const start = () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        const path = location.pathname;
        if (!path.startsWith("/app") || path.startsWith("/app/locked") || !navigator.onLine) return;
        const last = Number(localStorage.getItem("authority-warm") || 0);
        if (Date.now() - last < 12 * 3_600_000) return;
        // Well after the screen has loaded, when the phone is idle: never competing with it.
        const warm = () => {
          localStorage.setItem("authority-warm", String(Date.now()));
          reg.active?.postMessage({ type: "warm" });
        };
        window.setTimeout(() => {
          if ("requestIdleCallback" in window) window.requestIdleCallback(warm, { timeout: 10_000 });
          else warm();
        }, 15_000);
      })
      .catch(() => {});
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
}

offlineSupport();
