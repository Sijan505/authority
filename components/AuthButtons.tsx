"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { forgetThisPhone } from "@/components/PushToggle";
import { copy } from "@/content/copy";

/** Goes to the sign-in screen (username and code), then back to callbackUrl. */
export function SignInButton({ label = copy.signIn.button, callbackUrl = "/app", className = "btn" }) {
  return (
    <Link href={`/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`} className={className}>
      {label}
    </Link>
  );
}

/** Forgets the screens and photos saved for offline use (public/sw.js), so the next person can't see them. */
export async function clearOfflineData() {
  try {
    localStorage.removeItem("authority-warm");
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("authority-pages") || k.startsWith("authority-images")).map((k) => caches.delete(k)));
    }
  } catch {
    // Signing out must never fail because of this.
  }
}

export function SignOutButton({ className = "link", callbackUrl = "/", label }: { className?: string; callbackUrl?: string; label?: string }) {
  return (
    <button
      type="button"
      onClick={async () => {
        // While still signed in: stop this device getting their notifications.
        await forgetThisPhone();
        await clearOfflineData();
        await signOut({ callbackUrl });
      }}
      className={className}
    >
      {label ?? copy.nav.signOut}
    </button>
  );
}
