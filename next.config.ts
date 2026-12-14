import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// Permissions-Policy allows geolocation for this site only: place lists use it for distances.
// Content-Security-Policy: only this site, Google sign-in avatars, Google Analytics (if
// NEXT_PUBLIC_ANALYTICS_ID is set) and Vercel Analytics may load. No site may frame this one.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://va.vercel-scripts.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://lh3.googleusercontent.com https://www.google-analytics.com https://www.googletagmanager.com",
  "font-src 'self' data:",
  "connect-src 'self' https://*.google-analytics.com https://www.googletagmanager.com https://vitals.vercel-insights.com",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  // The site lives at www.authoritynepal.com. The old Vercel address still builds from this
  // repository, so every visit there is sent on to the same page on the real domain.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "authority-five.vercel.app" }],
        destination: "https://www.authoritynepal.com/:path*",
        permanent: true,
      },
    ];
  },
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The service worker must always be checked for a new version.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/" }] },
      // Admin pages and the admin login are never cached or indexed.
      {
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/admin-login",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
  // Almost every page depends on the signed-in member, so pages render per request.
  cacheComponents: false,
  experimental: {
    // Offline: a page change or a save (server action) made with no connection waits and is
    // retried once the network is back, instead of failing; components/OfflineBanner.tsx says so.
    useOffline: true,
    // Keep pages the member just saw in the phone's memory for 30s, so going back to a tab
    // is instant. Saving anything (server actions) and the chat screens' live refresh still
    // fetch fresh data.
    staleTimes: { dynamic: 30 },
    serverActions: {
      // Payment screenshots are capped at 2 MB (lib/validation.ts); place photos are shrunk on the
      // phone so an upload of up to five stays under 3.8 MB (components/PlacePhotoPicker.tsx).
      // Vercel Functions accept at most 4.5 MB.
      bodySizeLimit: "4mb",
    },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "lh3.googleusercontent.com" }],
  },
  turbopack: {
    rules: {
      // Loaders run last to first: Tailwind, then fallbacks for iOS 15's missing color-mix().
      // The browser targets (package.json "browserslist") include Safari 15.4.
      "*.css": {
        loaders: ["./config/legacy-css-loader.cjs", "@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
