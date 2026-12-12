import type { MetadataRoute } from "next";
import { copy } from "@/content/copy";

/**
 * The installable app ("Install app" in Chrome on Android, "Add to Home Screen" on
 * iPhone), opening full screen without the browser bar. Anyone can install it; only
 * admin-verified members get past the gate in app/app/layout.tsx. The same manifest
 * is what a Play Store wrapper (Trusted Web Activity) reads later.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Authority",
    short_name: "Authority",
    description: copy.meta.description,
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    // Velvet maroon like the app, so the splash screen flows straight into the app intro.
    background_color: "#2b0911",
    theme_color: "#2b0911",
    categories: ["lifestyle", "news", "social"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Gold star on velvet maroon (public/icons/icon.svg); the star sits inside the safe zone, so Android can crop to any shape.
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Concierge", url: "/app/concierge" },
      { name: "Discover", url: "/app/discover" },
      { name: "Forum", url: "/app/forum" },
    ],
  };
}
