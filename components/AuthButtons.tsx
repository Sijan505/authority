"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { copy } from "@/content/copy";

/** Goes to the sign-in screen (username and code), then back to callbackUrl. */
export function SignInButton({ label = copy.signIn.button, callbackUrl = "/app", className = "btn" }) {
  return (
    <Link href={`/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`} className={className}>
      {label}
    </Link>
  );
}

export function SignOutButton({ className = "link", callbackUrl = "/" }) {
  return (
    <button type="button" onClick={() => signOut({ callbackUrl })} className={className}>
      {copy.nav.signOut}
    </button>
  );
}
