"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { registerServiceWorker, useAutoPush } from "@/components/PushToggle";
import { useSwipeTabs } from "@/components/useSwipeTabs";
import { copy } from "@/content/copy";
import { THEME_COLORS, THEME_KEY } from "@/lib/app-theme";

const t = copy.app.tabs;

// Simple line icons, drawn at 24×24 with currentColor.
const icons: Record<string, React.ReactNode> = {
  home: <path d="M4 10.5 12 4l8 6.5V20h-5v-5.5H9V20H4z" />,
  discover: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
    </>
  ),
  concierge: (
    <>
      <path d="M4 17h16M6 17a6 6 0 0 1 12 0M12 8V6.5M10.5 6.5h3" />
      <path d="M3.5 20h17" />
    </>
  ),
  articles: (
    <>
      <path d="M5 4.5h11.5v15H6.5A1.5 1.5 0 0 1 5 18z" />
      <path d="M16.5 8.5H19V18a1.5 1.5 0 0 1-3 0M8 8h5.5M8 11h5.5M8 14h3.5" />
    </>
  ),
  // Messages and members in one tab: two speech bubbles, one behind the other.
  connect: (
    <>
      <path d="M3.5 5h12v8.5H9L5.5 16.5v-3h-2z" />
      <path d="M15.5 9h5v8.5h-2v3L15 17.5H9.5v-4" />
    </>
  ),
  account: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
    </>
  ),
};

const tabs: { key: string; href: string; label: string; match?: string[] }[] = [
  { key: "home", href: "/app", label: t.home },
  { key: "articles", href: "/fields", label: t.fields, match: ["/fields", "/app/discover"] },
  { key: "connect", href: "/app/messages", label: t.connect, match: ["/app/messages", "/app/members", "/app/events"] },
  { key: "concierge", href: "/app/concierge", label: t.concierge },
  { key: "account", href: "/app/account", label: t.account },
];

// Set once a member opens the app in this browser tab (sessionStorage), read when they move on to Fields.
const FROM_APP_KEY = "authority-in-app";
const noSubscribe = () => () => {};
const readFromApp = () => sessionStorage.getItem(FROM_APP_KEY) === "1";

type Badges = { messages: number; requests: number; notifications: number; field?: { slug: string; name: string } | null; signedIn?: boolean };

/**
 * The app's bottom tab bar. It shows on /app pages, and on every page when the site
 * runs as the installed app, so members can always get back to the dashboard.
 */
export function AppTabBar() {
  const pathname = usePathname();
  const [standalone, setStandalone] = useState(false);
  const [badges, setBadges] = useState<Badges>({ messages: 0, requests: 0, notifications: 0 });
  const fromApp = useSyncExternalStore(noSubscribe, readFromApp, () => false);
  const inApp = pathname === "/app" || pathname.startsWith("/app/");
  // Fields and articles are public pages; they keep the tab bar when a member reaches them from the app.
  const reading = pathname.startsWith("/fields") || pathname.startsWith("/articles/");
  const shown = (inApp || standalone || (reading && fromApp)) && !pathname.startsWith("/admin");

  useEffect(() => {
    if (inApp) sessionStorage.setItem(FROM_APP_KEY, "1");
  }, [inApp]);

  // A website page opened from the app (a field, an article) follows the app's light or dark
  // setting: mark it for the CSS, and set the theme if the page was loaded directly.
  useEffect(() => {
    const h = document.documentElement;
    const reading = shown && !inApp;
    h.classList.toggle("app-reading", reading);
    if (!reading || h.dataset.appTheme) return;
    try {
      const c = localStorage.getItem(THEME_KEY) || "light";
      const dark = c === "dark" || (c === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
      h.dataset.appTheme = dark ? "dark" : "light";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? THEME_COLORS.dark : THEME_COLORS.light);
    } catch {}
  }, [shown, inApp]);

  useEffect(() => {
    const mq = window.matchMedia("(display-mode: standalone)");
    const update = () => setStandalone(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Badge counts: on each screen change, when the app comes back, and every 30 seconds.
  useEffect(() => {
    if (!shown) return;
    registerServiceWorker();
    let alive = true;
    const load = () =>
      fetch("/api/app/badges", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((b: Badges | null) => alive && b && setBadges(b))
        .catch(() => {});
    load();
    const id = window.setInterval(load, 30_000);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [shown, pathname]);

  // Phone notifications come on by themselves in the installed app (components/PushToggle.tsx).
  useAutoPush(standalone && !!badges.signedIn);

  const count: Record<string, number> = { connect: badges.requests + badges.messages };
  // A member's Fields tab carries their own field's name and opens its articles.
  const myField = badges.field;
  const items = tabs.map((tab) => (tab.key === "articles" && myField ? { ...tab, href: `/fields/${myField.slug}`, label: myField.name } : tab));
  // Swipe order, left to right: Connect's three screens sit side by side between Fields and Concierge.
  useSwipeTabs(
    [
      { href: "/app", label: t.home },
      { href: items[1].href, label: items[1].label },
      { href: "/app/messages", label: t.messages },
      { href: "/app/members", label: t.members },
      { href: "/app/events", label: copy.events.tab },
      { href: "/app/concierge", label: t.concierge },
      { href: "/app/account", label: t.account },
    ],
    shown,
  );
  const isActive = (tab: (typeof items)[number]) => (tab.href === "/app" ? pathname === "/app" : (tab.match ?? [tab.href]).some((p) => pathname.startsWith(p)));
  const activeIndex = items.findIndex(isActive);
  if (!shown) return null;

  return (
    <nav aria-label="App" className="app-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ivory/95 text-ink backdrop-blur">
      <ul className="relative mx-auto grid max-w-xl grid-cols-5">
        {items.map((tab) => {
          const active = isActive(tab);
          return (
            <li key={tab.key}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-[0.625rem] tracking-[0.14em] uppercase transition-colors ${
                  active ? "text-tika" : "text-mute hover:text-ink"
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {icons[tab.key]}
                </svg>
                {tab.label}
                {count[tab.key] > 0 && (
                  <span className="absolute top-2 left-[calc(50%+6px)] grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[0.5625rem] font-semibold tracking-normal text-ink">
                    {count[tab.key] > 9 ? "9+" : count[tab.key]}
                    <span className="sr-only"> new</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
        {/* One underline that glides to the active tab. */}
        {activeIndex >= 0 && (
          <li aria-hidden="true" className="tab-glide pointer-events-none absolute bottom-1.5 left-0 w-1/5 px-5" style={{ transform: `translateX(${activeIndex * 100}%)` }}>
            <span className="block h-px bg-tika" />
          </li>
        )}
      </ul>
    </nav>
  );
}
