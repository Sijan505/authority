"use client";

import { useState } from "react";

/** Shares the member's profile link: the phone's share sheet, or copies it where there is none. */
export function ShareProfile({ path, title, label, copiedLabel, className }: { path: string; title: string; label: string; copiedLabel: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = new URL(path, window.location.origin).toString();
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Closing the share sheet throws; nothing to do.
    }
  };
  return (
    <button type="button" onClick={share} className={className} aria-live="polite">
      {copied ? copiedLabel : label}
    </button>
  );
}
