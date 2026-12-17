"use client";

import { useState } from "react";

/** "Share": the phone's share sheet with a link to the member's profile, or copies the link. */
export function ProfileShare({ path, title, label, copied, className }: { path: string; title: string; label: string; copied: string; className?: string }) {
  const [done, setDone] = useState(false);
  const share = async () => {
    const url = new URL(path, window.location.origin).toString();
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setDone(true);
      window.setTimeout(() => setDone(false), 2000);
    } catch {
      // Closing the share sheet is not an error.
    }
  };
  return (
    <button type="button" onClick={share} className={className} aria-live="polite">
      {done ? copied : label}
    </button>
  );
}
