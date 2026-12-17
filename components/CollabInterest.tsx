"use client";

import { useActionState, useState } from "react";
import { toggleCollabInterest } from "@/app/actions/brand-collabs";
import { collabText as t } from "@/content/brand-collabs";
import { NOTE_MAX } from "@/lib/brand-collabs";
import type { ActionState } from "@/lib/validation";

/** "I'm interested" with an optional note for the team, or taking it back. */
export function CollabInterest({ collabId, interested, open }: { collabId: string; interested: boolean; open: boolean }) {
  const [state, action, pending] = useActionState(toggleCollabInterest, {} as ActionState);
  const [writing, setWriting] = useState(false);
  return (
    <form action={action} className="w-full">
      <input type="hidden" name="collabId" value={collabId} />
      {interested ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="ev-going-badge">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            {t.youreIn}
          </span>
          <button type="submit" disabled={pending} className="text-[0.875rem] text-mute underline underline-offset-4 hover:text-ink disabled:opacity-60">
            {t.takeBack}
          </button>
        </div>
      ) : !open ? (
        <button type="button" disabled className="flex h-[50px] w-full items-center justify-center rounded-2xl bg-ink text-[0.9375rem] font-bold text-ivory opacity-50">
          {t.closed}
        </button>
      ) : (
        <div className="space-y-3">
          {writing ? (
            <textarea
              name="note"
              rows={3}
              maxLength={NOTE_MAX}
              autoFocus
              placeholder={t.notePlaceholder}
              aria-label={t.notePlaceholder}
              className="input w-full !rounded-[12px] text-[0.9375rem]"
            />
          ) : (
            <button type="button" onClick={() => setWriting(true)} className="text-[0.875rem] text-mute underline underline-offset-4 hover:text-ink">
              + {t.addNote}
            </button>
          )}
          <button type="submit" disabled={pending} className="flex h-[50px] w-full items-center justify-center rounded-2xl bg-ink text-[0.9375rem] font-bold text-ivory disabled:opacity-50">
            {pending ? "…" : t.imIn}
          </button>
        </div>
      )}
      <p className={`mt-2 min-h-5 text-[0.8125rem] ${state.message && !state.ok ? "text-error" : "text-mute"}`} aria-live="polite">
        {state.message ?? ""}
      </p>
    </form>
  );
}
