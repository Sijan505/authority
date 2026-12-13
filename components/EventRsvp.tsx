"use client";

import { useActionState } from "react";
import { toggleRsvp } from "@/app/actions/events";
import { copy } from "@/content/copy";
import type { ActionState } from "@/lib/validation";

const t = copy.events;

/** "I'm going" / "Can't make it" for one event. */
export function EventRsvp({ eventId, going, full, over }: { eventId: string; going: boolean; full: boolean; over: boolean }) {
  const [state, action, pending] = useActionState(toggleRsvp, {} as ActionState);
  const blocked = !going && (full || over);
  return (
    <form action={action} className="w-full">
      <input type="hidden" name="eventId" value={eventId} />
      {going ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="ev-going-badge">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            {t.youreGoing}
          </span>
          {!over && (
            <button type="submit" disabled={pending} className="text-[0.875rem] text-mute underline underline-offset-4 hover:text-ink disabled:opacity-60">
              {t.cancel}
            </button>
          )}
        </div>
      ) : (
        <button type="submit" disabled={pending || blocked} className="btn w-full !rounded-full disabled:opacity-50">
          {over ? t.over : full ? t.full : pending ? "…" : t.imGoing}
        </button>
      )}
      <p className={`mt-2 min-h-5 text-[0.8125rem] ${state.message && !state.ok ? "text-error" : "text-mute"}`} aria-live="polite">
        {state.message ?? ""}
      </p>
    </form>
  );
}
