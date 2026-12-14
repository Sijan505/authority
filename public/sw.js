// Authority service worker: offline support and push notifications.
//
// Offline: every screen a member opens is saved on the phone, so it opens again with no
// connection (the newest copy wins whenever there is one). The app's code, fonts and icons are
// kept too, and members' photos are shown from the phone while a fresh copy loads. With no saved
// copy, /offline.html is shown. Saves made offline are retried by Next.js itself
// (experimental.useOffline). Admin pages and sign-in are never saved, and signing out clears
// everything saved (components/AuthButtons.tsx).

const VERSION = "v1";
const STATIC = `authority-static-${VERSION}`; // code, fonts, icons: never change at a given URL
const PAGES = `authority-pages-${VERSION}`; // screens (HTML) and their data (RSC)
const IMAGES = `authority-images-${VERSION}`; // members' photos
const OFFLINE_URL = "/offline.html";
const MAX_PAGES = 200;
const MAX_IMAGES = 300;

// Screens saved straight after sign-in, so the main tabs open offline even before a visit.
const WARM = ["/app", "/app/events", "/app/places/gaas", "/app/places/baas", "/app/places/kapas", "/app/members", "/app/messages", "/app/notifications", "/app/account", "/app/concierge", "/app/forum", "/app/discover"];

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

/** Network first, saved copy when offline. */
async function networkFirst(request, fallbackToOfflinePage) {
  const cache = await caches.open(PAGES);
  try {
    const res = await fetch(request);
    if (savable(res)) {
      await cache.put(request, res.clone());
      trim(PAGES, MAX_PAGES);
    }
    return res;
  } catch (err) {
    const saved = await cache.match(request, { ignoreVary: true });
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
    event.respondWith(networkFirst(request, true));
    return;
  }

  // Moving between screens inside the app: Next.js asks for the screen's data (RSC).
  if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) {
    event.respondWith(networkFirst(request, false));
    return;
  }
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  // Save the main screens in the background (sent by instrumentation-client.ts once signed in).
  if (data.type === "warm") {
    event.waitUntil(
      caches.open(PAGES).then((cache) =>
        Promise.all(
          WARM.map((p) =>
            fetch(p, { credentials: "same-origin", redirect: "manual" })
              .then((res) => (savable(res) ? cache.put(p, res) : null))
              .catch(() => null),
          ),
        ),
      ),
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
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      // Large icon: the Authority star on ivory. Badge: the small status-bar icon,
      // which Android draws as a white silhouette, so it is a transparent outline.
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      timestamp: data.timestamp || Date.now(),
      vibrate: [60, 40, 60],
      lang: "en",
      data: { url: data.url || "/app" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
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
