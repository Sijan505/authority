"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";

/**
 * A membership card that turns over when tapped, clicked, or pressed with Enter or Space.
 * The two faces are rendered on the server and passed in; this only handles the turn
 * (globals.css, "Card flip").
 */
export function FlipCard({ front, back, label, hint }: { front: ReactNode; back: ReactNode; label: string; hint: string }) {
  const [flipped, setFlipped] = useState(false);
  const toggle = () => setFlipped((f) => !f);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  };

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-pressed={flipped}
        aria-label={label}
        onClick={toggle}
        onKeyDown={onKey}
        className="card-flip mx-auto block w-full max-w-[400px] cursor-pointer rounded-[1.125rem] outline-none focus-visible:ring-2 focus-visible:ring-tika focus-visible:ring-offset-4"
      >
        <div className="card-flip-inner relative aspect-[1.586] w-full" data-flipped={flipped || undefined}>
          <div className="member-card card-face absolute inset-0 overflow-hidden" aria-hidden={flipped}>
            {front}
          </div>
          <div className="member-card card-face card-face-back absolute inset-0 overflow-hidden" aria-hidden={!flipped}>
            {back}
          </div>
        </div>
      </div>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[0.8125rem] text-mute">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5" />
        </svg>
        {hint}
      </p>
    </div>
  );
}
