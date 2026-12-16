"use client";

// "Get the app": a full-screen guide in the style of the "Register your interest" form. It is
// mounted once in the root layout and opened by <InstallAppButton>. The guide picks the right
// way to install for the visitor's phone or computer:
//  - Chrome/Edge/Android with an install prompt: one "Install now" button
//  - iPhone/iPad: Share → Add to Home Screen, with an arrow towards Safari's toolbar
//  - in-app browsers (Instagram, Facebook…): open the page in Safari first
//  - Android without a prompt: the browser menu
//  - a computer: a QR code to open the site on a phone
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LOGO_PATH } from "@/components/Decor";
import { copy } from "@/content/copy";

const OPEN_EVENT = "authority:install";
const HASH = "get-the-app";
const t = copy.install;

// Chrome's install event; not in the DOM typings yet.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

// The browser offers the install prompt once, early, so it is kept here for whenever the guide opens.
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // our own button instead of the browser's mini bar
    deferred = e as InstallEvent;
    listeners.forEach((f) => f());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((f) => f());
  });
}

export const openInstallGuide = () => window.dispatchEvent(new Event(OPEN_EVENT));

type Platform = "ios" | "inApp" | "android" | "desktop";

function detect(): Platform {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (/FBAN|FBAV|Instagram|Line\/|Twitter|TikTok|musical_ly|Snapchat|LinkedInApp/i.test(ua)) return "inApp";
  if (ios) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
const subscribeStandalone = (cb: () => void) => {
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/** Whether the browser is holding an install prompt for us. */
const subscribePrompt = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
const useCanPrompt = () =>
  useSyncExternalStore(
    subscribePrompt,
    () => !!deferred,
    () => false,
  );

/**
 * Opens the guide. Hidden inside the installed app. Tapped before the page's scripts have
 * loaded (common on a slow phone), the link sets #get-the-app, which the guide picks up as
 * soon as it is ready, instead of leaving the page.
 */
export function InstallAppButton({ className = "btn", children = t.cta }: { className?: string; children?: React.ReactNode }) {
  const hidden = useSyncExternalStore(subscribeStandalone, isStandalone, () => false);
  if (hidden) return null;
  return (
    <a
      href={`#${HASH}`}
      className={className}
      onClick={(e) => {
        e.preventDefault();
        openInstallGuide();
      }}
    >
      <PhoneGlyph />
      {children}
    </a>
  );
}

function PhoneGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="mr-2 h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M10.5 18.5h3" />
    </svg>
  );
}

/** A phone whose home screen fills with apps, then Authority's icon drops in and settles. */
function PhoneScene() {
  return (
    <div className="ins-phone" aria-hidden="true">
      <span className="ins-notch" />
      <div className="ins-grid">
        {Array.from({ length: 11 }, (_, i) => (
          <span key={i} className="ins-app" style={{ animationDelay: `${150 + i * 45}ms` }} />
        ))}
        <span className="ins-icon">
          <svg viewBox="0 0 48 48" fill="none">
            <path d={LOGO_PATH} pathLength={1} transform="translate(4.8 4.6) scale(.8)" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="ins-glow" />
        </span>
      </div>
      <span className="ins-label">AUTHORITY</span>
    </div>
  );
}

/** Numbered instructions that slide in one after another. */
function Steps({ steps }: { steps: readonly { title: string; body: string }[] }) {
  return (
    <ol className="mt-8 border-t border-ink">
      {steps.map((s, i) => (
        <li key={s.title} className="inq-next grid grid-cols-[3rem_1fr] border-b border-line py-5" style={{ animationDelay: `${200 + i * 160}ms` }}>
          <span className="font-serif text-2xl text-tika tabular-nums">{String(i + 1).padStart(2, "0")}</span>
          <span>
            <b className="flex items-center gap-2 font-serif text-[1.375rem] font-normal">
              {s.title}
              {i === 0 && s.title.includes("Share") && <ShareIcon />}
            </b>
            <span className="text-[0.9375rem] text-mute">{s.body}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 text-[#0a84ff]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 9.5H6.5v11h11v-11H16M12 3v11M8.5 6.5 12 3l3.5 3.5" />
    </svg>
  );
}

/** The site's address as a QR code, drawn on the phone of a visitor using a computer. */
function Qr({ url }: { url: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let alive = true;
    import("qrcode")
      .then((q) => q.toString(url, { type: "svg", margin: 1, color: { dark: "#3b1a12", light: "#fffef8" } }))
      .then((s) => alive && setSvg(s))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url]);
  return (
    <div className="inq-next mt-8 inline-block rounded-2xl border border-line bg-paper p-4 shadow-sm" style={{ animationDelay: "200ms" }}>
      <div className="h-44 w-44" role="img" aria-label={url} dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="mt-3 text-center text-xs tracking-[0.12em] text-mute">{url.replace(/^https?:\/\//, "")}</p>
    </div>
  );
}

export function InstallGuide() {
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<"intro" | "how" | "done">("intro");
  const [platform, setPlatform] = useState<Platform>("desktop");
  const canPrompt = useCanPrompt();
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const returnTo = useRef<Element | null>(null);

  useEffect(() => {
    const onOpen = () => {
      returnTo.current = document.activeElement;
      setPlatform(detect());
      setStage("intro");
      setDismissed(false);
      setCopied(false);
      setOpen(true);
    };
    // A #get-the-app link opens the guide too: on arrival, or when tapped before the
    // button's own click handler was ready.
    const onHash = () => {
      if (window.location.hash !== `#${HASH}`) return;
      history.replaceState(null, "", window.location.pathname + window.location.search);
      onOpen();
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    window.addEventListener("hashchange", onHash);
    onHash();
    return () => {
      window.removeEventListener(OPEN_EVENT, onOpen);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  // While open: no page scroll behind, focus inside, Escape closes.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Each step starts at the top (the intro is taller than a phone screen, so it's often scrolled).
  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [stage]);

  const close = () => {
    setOpen(false);
    (returnTo.current as HTMLElement | null)?.focus?.();
  };

  const install = async () => {
    if (!deferred) return;
    setBusy(true);
    try {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null; // the event can only be used once
      listeners.forEach((f) => f());
      if (outcome === "accepted") setStage("done");
      else setDismissed(true);
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
    } catch {}
  };

  if (!open) return null;

  // The one-tap prompt wins wherever the browser offers it (Android Chrome, desktop Chrome/Edge).
  const how: Platform | "prompt" = canPrompt && platform !== "ios" && platform !== "inApp" ? (platform === "desktop" ? "desktop" : "prompt") : platform;
  const progress = stage === "intro" ? 0.34 : stage === "how" ? 0.7 : 1;
  const titleId = "install-title";

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      className="inq-overlay fixed inset-0 z-[70] flex flex-col bg-ivory text-ink outline-none"
    >
      <div className="h-px w-full bg-line">
        <div className="inq-bar h-px origin-left" style={{ transform: `scaleX(${progress})` }} />
      </div>

      <div className="flex items-center justify-between px-6 py-5 md:px-10">
        <span className="wordmark-gradient font-serif text-lg tracking-[0.3em]">{copy.brand.wordmark}</span>
        <button type="button" onClick={close} className="-mr-2 min-h-11 px-2 text-sm text-mute hover:text-ink">
          {t.close} ✕
        </button>
      </div>

      <div ref={scrollRef} className="flex flex-1 flex-col overflow-y-auto px-6 pb-16 md:px-10">
        <div key={stage} className="inq-step mx-auto my-auto w-full max-w-[960px]">
          {stage === "intro" && (
            <div className="grid items-center gap-8 md:grid-cols-[1.15fr_1fr] md:gap-16">
              <div>
                <div className="mb-6 flex items-center gap-3">
                  <svg viewBox="0 0 48 48" className="inq-star h-8 w-8 text-tika" fill="none" aria-hidden="true">
                    <path d={LOGO_PATH} pathLength={1} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
                  </svg>
                  <p className="text-xs tracking-[0.32em] text-tika uppercase">{t.intro.eyebrow}</p>
                </div>
                <h2 id={titleId} className="text-[clamp(2.125rem,7vw,5rem)] leading-[1.02] font-light">
                  {t.intro.heading}
                </h2>
                <p className="mt-6 max-w-[46ch] text-lg text-mute">{t.intro.body}</p>
                <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3">
                  <button type="button" onClick={() => setStage("how")} className="btn">
                    {t.intro.start} →
                  </button>
                  <span className="text-xs tracking-[0.2em] text-mute uppercase">{t.intro.time}</span>
                </div>
              </div>
              <div className="order-first md:order-none">
                <PhoneScene />
              </div>
            </div>
          )}

          {stage === "how" && (
            <div className="max-w-[720px]">
              <p className="mb-4 text-xs tracking-[0.25em] text-tika">02 →</p>

              {how === "prompt" && (
                <>
                  <h2 id={titleId} className="text-[clamp(1.875rem,4.5vw,3rem)] leading-[1.1] font-light">
                    {t.prompt.heading}
                  </h2>
                  <p className="mt-4 max-w-[52ch] text-lg text-mute">{dismissed ? t.prompt.dismissed : t.prompt.body}</p>
                  {!dismissed && (
                    <button type="button" onClick={install} disabled={busy} className="btn ins-pulse mt-10">
                      {busy ? t.prompt.installing : t.prompt.install}
                    </button>
                  )}
                </>
              )}

              {how === "ios" && (
                <>
                  <h2 id={titleId} className="text-[clamp(1.875rem,4.5vw,3rem)] leading-[1.1] font-light">
                    {t.ios.heading}
                  </h2>
                  <Steps steps={t.ios.steps} />
                </>
              )}

              {how === "inApp" && (
                <>
                  <h2 id={titleId} className="text-[clamp(1.875rem,4.5vw,3rem)] leading-[1.1] font-light">
                    {t.inApp.heading}
                  </h2>
                  <p className="mt-4 max-w-[52ch] text-lg text-mute">{t.inApp.body}</p>
                  <button type="button" onClick={copyLink} className="btn mt-10">
                    {copied ? `✓ ${t.inApp.copied}` : t.inApp.copy}
                  </button>
                </>
              )}

              {how === "android" && (
                <>
                  <h2 id={titleId} className="text-[clamp(1.875rem,4.5vw,3rem)] leading-[1.1] font-light">
                    {t.android.heading}
                  </h2>
                  <Steps steps={t.android.steps} />
                </>
              )}

              {how === "desktop" && (
                <>
                  <h2 id={titleId} className="text-[clamp(1.875rem,4.5vw,3rem)] leading-[1.1] font-light">
                    {t.desktop.heading}
                  </h2>
                  <p className="mt-4 max-w-[52ch] text-lg text-mute">{t.desktop.body}</p>
                  <Qr url={window.location.origin} />
                  {canPrompt && (
                    <p className="mt-8">
                      <button type="button" onClick={install} disabled={busy} className="btn btn-alt">
                        {busy ? t.prompt.installing : t.desktop.orHere}
                      </button>
                    </p>
                  )}
                </>
              )}

              <button type="button" onClick={() => setStage("intro")} className="mt-10 block min-h-11 px-0 text-sm text-mute hover:text-ink">
                ← {t.back}
              </button>
            </div>
          )}

          {stage === "done" && (
            <div className="grid items-center gap-8 md:grid-cols-[1.15fr_1fr] md:gap-16">
              <div>
                <p className="mb-6 text-xs tracking-[0.32em] text-tika uppercase">✓ {t.done.eyebrow}</p>
                <h2 id={titleId} className="text-[clamp(2.125rem,7vw,5rem)] leading-[1.02] font-light">
                  {t.done.heading}
                </h2>
                <p className="mt-6 max-w-[46ch] text-lg text-mute">{t.done.body}</p>
                <button type="button" onClick={close} className="btn mt-10">
                  {t.done.close}
                </button>
              </div>
              <div className="order-first md:order-none">
                <PhoneScene />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* On an iPhone, Safari's Share button sits in the bottom toolbar: point at it. */}
      {stage === "how" && how === "ios" && (
        <div className="ins-hint pointer-events-none absolute inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col items-center text-tika" aria-hidden="true">
          <span className="text-[0.6875rem] tracking-[0.25em] uppercase">{t.ios.hint}</span>
          <svg viewBox="0 0 24 24" className="mt-1 h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 4v15M6 13l6 6 6-6" />
          </svg>
        </div>
      )}
    </div>
  );
}
