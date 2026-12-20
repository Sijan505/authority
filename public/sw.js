// Authority service worker: offline support and push notifications.
//
// Offline: every screen a member opens is saved on the phone, so it opens again with no
// connection (the newest copy wins whenever there is one). The app's code, fonts and icons are
// kept too, and members' photos are shown from the phone while a fresh copy loads. With no saved
// copy, /offline.html is shown. Saves made offline are retried by Next.js itself
// (experimental.useOffline). Admin pages and sign-in are never saved, and signing out clears
// everything saved (components/AuthButtons.tsx).

const VERSION = "v2";
const STATIC = `authority-static-${VERSION}`; // code, fonts, icons: never change at a given URL
const PAGES = `authority-pages-${VERSION}`; // screens (HTML) and their data (RSC)
const IMAGES = `authority-images-${VERSION}`; // members' photos
const OFFLINE_URL = "/offline.html";
const MAX_PAGES = 200;
const MAX_IMAGES = 300;

// The main tabs, saved in the background (one at a time, when the app is idle) so they open
// offline even before a visit. Kept short: each one is a full page render on the server.
const WARM = ["/app", "/app/events", "/app/messages", "/app/account"];

// Never saved: admin, sign-in, auth, and anything that isn't a page or a photo.
const NEVER = [/^\/admin/, /^\/admin-login/, /^\/api\/auth/, /^\/signin/, /^\/auth/, /^\/sw\.js$/];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((c) => c.addAll([OFFLINE_URL, "/icons/icon-192.png", "/icons/icon-512.png", "/icons/badge-96.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  const keep = [STATIC, PAGES, IMAGES];
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("authority-") && !keep.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Keeps a cache to its newest `max` entries. */
async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  if (keys.length > max) await Promise.all(keys.slice(0, keys.length - max).map((k) => cache.delete(k)));
}

const savable = (res) => res && res.ok && res.type === "basic" && !res.redirected;

/**
 * Network first, saved copy when offline. The page goes to the screen as it streams in;
 * saving the copy happens alongside, never in front of it.
 */
async function networkFirst(request, event, fallbackToOfflinePage) {
  try {
    const res = await fetch(request);
    if (savable(res)) {
      const copy = res.clone();
      event.waitUntil(
        caches
          .open(PAGES)
          .then((cache) => cache.put(request, copy))
          .then(() => trim(PAGES, MAX_PAGES))
          .catch(() => {}),
      );
    }
    return res;
  } catch (err) {
    const saved = await caches.match(request, { ignoreVary: true, cacheName: PAGES });
    if (saved) return saved;
    if (fallbackToOfflinePage) {
      const offline = await caches.match(OFFLINE_URL);
      if (offline) return offline;
    }
    throw err;
  }
}

/** Saved copy first; fetched and saved the first time. */
async function cacheFirst(request, name) {
  const cache = await caches.open(name);
  const saved = await cache.match(request);
  if (saved) return saved;
  const res = await fetch(request);
  if (savable(res)) cache.put(request, res.clone());
  return res;
}

/** Saved copy at once, refreshed in the background. */
async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(IMAGES);
  const saved = await cache.match(request);
  const fresh = fetch(request)
    .then((res) => {
      if (savable(res)) cache.put(request, res.clone()).then(() => trim(IMAGES, MAX_IMAGES));
      return res;
    })
    .catch(() => saved);
  if (saved) {
    event.waitUntil(fresh);
    return saved;
  }
  return fresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;
  if (NEVER.some((re) => re.test(path))) return;

  // The app's code and styles (their names change with each release), fonts and icons.
  if (path.startsWith("/_next/static/") || path.startsWith("/icons/") || path.startsWith("/email/") || /\.(woff2?|ttf|otf)$/.test(path)) {
    event.respondWith(cacheFirst(request, STATIC));
    return;
  }

  // Members' photos, place and post photos: from the phone, refreshed in the background.
  if (request.destination === "image" && path.startsWith("/api/")) {
    event.respondWith(staleWhileRevalidate(request, event));
    return;
  }

  // Opening a screen (a full page load).
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, event, true));
    return;
  }

  // Moving between screens inside the app: Next.js asks for the screen's data (RSC).
  if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) {
    event.respondWith(networkFirst(request, event, false));
    return;
  }
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  // Save the main screens in the background (sent by instrumentation-client.ts once signed in).
  if (data.type === "warm") {
    // One at a time, so the background saving never crowds out what the member is opening.
    event.waitUntil(
      caches.open(PAGES).then(async (cache) => {
        for (const p of WARM) {
          try {
            const res = await fetch(p, { credentials: "same-origin", redirect: "manual" });
            if (savable(res)) await cache.put(p, res);
          } catch {
            return;
          }
        }
      }),
    );
  }
  // Signing out: forget every saved screen and photo.
  if (data.type === "clear") {
    event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(IMAGES)]));
  }
});

// ---------- Push notifications ----------

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Authority";
  const url = data.url || "/app";
  const chat = data.kind === "message" || data.kind === "mention" || data.kind === "group.reply" || data.kind === "group.message";
  event.waitUntil(
    (async () => {
      // Already reading that conversation, in front of them: no need to buzz.
      const target = new URL(url, self.location.origin);
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const reading = windows.some((w) => {
        const at = new URL(w.url);
        return w.focused && w.visibilityState === "visible" && at.pathname === target.pathname;
      });
      // Every push must show a notification: Safari (iPhone and Mac) withdraws the permission
      // after a few pushes that show nothing. One for the chat already open is shown silently and
      // closed straight away, so it never buzzes.
      const quiet = reading && chat;
      await self.registration.showNotification(title, {
        body: data.body || "",
        // Large icon: the sender's photo (a signed link from the server), else the Authority star.
        // Badge: the Authority star in the status bar, which Android draws as a white silhouette.
        icon: data.icon || "/icons/icon-192.png",
        badge: "/icons/badge-96.png",
        // One notification per conversation: a new message replaces the last and buzzes again.
        tag: data.tag || undefined,
        renotify: Boolean(data.tag) && !quiet,
        timestamp: data.timestamp || Date.now(),
        vibrate: quiet ? [] : chat ? [80, 60, 80] : [60, 40, 60],
        silent: quiet,
        lang: "en",
        // Messages get Reply and Dismiss buttons, as chat apps do (Android and computers).
        actions: chat
          ? [
              { action: "reply", title: "Reply" },
              { action: "dismiss", title: "Dismiss" },
            ]
          : [{ action: "open", title: "Open" }],
        data: { url },
      });
      if (quiet) {
        const shown = await self.registration.getNotifications(data.tag ? { tag: data.tag } : undefined);
        shown.forEach((n) => n.close());
      }
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "dismiss") return;
  const url = new URL(event.notification.data?.url || "/app", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      // Reuse an open Authority window if there is one.
      for (const w of windows) {
        if (new URL(w.url).origin === self.location.origin && "focus" in w) {
          w.navigate(url);
          return w.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
