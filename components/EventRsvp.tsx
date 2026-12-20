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

/** A small "I'm going" / "✓ Going" button for an event card in the list. Tapping "Going" takes it back. */
export function EventGoingButton({ eventId, going, full, over }: { eventId: string; going: boolean; full: boolean; over: boolean }) {
  const [state, action, pending] = useActionState(toggleRsvp, {} as ActionState);
  if (over && !going) return null;
  const cls = "inline-flex h-8 items-center rounded-[9px] px-3.5 text-[0.8125rem] font-semibold whitespace-nowrap disabled:opacity-50";
  return (
    <form action={action}>
      <input type="hidden" name="eventId" value={eventId} />
      {going ? (
        <button type="submit" disabled={pending || over} aria-label={over ? t.youreGoing : `${t.youreGoing}. ${t.cancel}`} className={`${cls} bg-ink text-ivory`}>
          ✓ {t.youreGoing}
        </button>
      ) : (
        <button type="submit" disabled={pending || full} className={`${cls} text-ink shadow-[inset_0_0_0_1px_var(--color-line)]`}>
          {full ? t.fullShort : pending ? "…" : t.imGoing}
        </button>
      )}
      {state.message && !state.ok && (
        <span role="alert" className="mt-1 block text-[0.75rem] text-error">
          {state.message}
        </span>
      )}
    </form>
  );
}

/** "Can't make it →": takes back "I'm going" (the event page's ticket row). */
export function EventCantMake({ eventId, label }: { eventId: string; label: string }) {
  const [state, action, pending] = useActionState(toggleRsvp, {} as ActionState);
  return (
    <form action={action}>
      <input type="hidden" name="eventId" value={eventId} />
      <button type="submit" disabled={pending} className="hover:text-ink disabled:opacity-60">
        {pending ? "…" : label}
      </button>
      {state.message && !state.ok && (
        <span role="alert" className="mt-1 block text-[0.75rem] text-error">
          {state.message}
        </span>
      )}
    </form>
  );
}
